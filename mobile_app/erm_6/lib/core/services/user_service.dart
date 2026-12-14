import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../constants/api_endpoints.dart';
import 'auth_service.dart';

class UserService {
  static const String _envUsersUrl = String.fromEnvironment('USERS_API_URL');
  static const String _localBaseUrl = '${ApiEndpoints.localHost}${ApiEndpoints.users}';
  static const String _emulatorBaseUrl = '${ApiEndpoints.emulatorHost}${ApiEndpoints.users}';

  static String? _activeBaseUrl;

  static List<String> _candidateBaseUrls() {
    if (_envUsersUrl.isNotEmpty) return [_envUsersUrl];
    if (_activeBaseUrl != null) return [_activeBaseUrl!];
    if (Platform.isAndroid) {
      return [_localBaseUrl, _emulatorBaseUrl];
    }
    return [_localBaseUrl];
  }

  static Map<String, String> _authHeaders({bool isJson = true}) {
    final token = AuthService.currentToken ?? '';
    return {
      if (isJson) 'Content-Type': 'application/json',
      if (token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  /// Chuẩn hóa URL ảnh từ Backend (http://localhost:5000/uploads/...) để hiển thị được trên Android
  static String? resolveAvatarUrl(String? rawUrl) {
    if (rawUrl == null || rawUrl.trim().isEmpty) return null;
    final clean = rawUrl.trim();
    if (Platform.isAndroid && _activeBaseUrl == _emulatorBaseUrl) {
      return clean
          .replaceFirst('http://localhost:5000', ApiEndpoints.emulatorOrigin)
          .replaceFirst('http://127.0.0.1:5000', ApiEndpoints.emulatorOrigin)
          .replaceFirst(ApiEndpoints.localOrigin, ApiEndpoints.emulatorOrigin);
    }
    if (ApiEndpoints.localOrigin != 'http://127.0.0.1:5000') {
      return clean
          .replaceFirst('http://localhost:5000', ApiEndpoints.localOrigin)
          .replaceFirst('http://127.0.0.1:5000', ApiEndpoints.localOrigin);
    }
    return clean;
  }

  /// 1. Lấy thông tin hồ sơ người dùng hiện tại: GET /api/users/me
  static Future<JsonMap> getMyProfile() async {
    final urls = _candidateBaseUrls();
    for (var i = 0; i < urls.length; i++) {
      final target = '${urls[i]}/me';
      try {
        final response = await http
            .get(Uri.parse(target), headers: _authHeaders())
            .timeout(const Duration(seconds: 12));

        _activeBaseUrl = urls[i];
        final decoded = jsonDecode(utf8.decode(response.bodyBytes));
        final JsonMap body = decoded is JsonMap ? decoded : {};

        if (response.statusCode >= 200 && response.statusCode < 300) {
          final data = body['data'];
          if (data is JsonMap) {
            AuthService.updateCachedUser(data);
          }
          return {
            'success': true,
            'message': body['message'] ?? 'Thành công',
            'data': data,
          };
        }
        return {
          'success': false,
          'message': body['message'] ?? 'Không tải được thông tin cá nhân (${response.statusCode})',
        };
      } on SocketException {
        if (i < urls.length - 1) continue;
        return {
          'success': false,
          'message': 'Không kết nối được tới máy chủ. Kiểm tra Backend đang chạy cổng 5000.',
        };
      } catch (e) {
        return {'success': false, 'message': 'Lỗi tải hồ sơ: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }

  /// 1B. Cập nhật thông tin hồ sơ cá nhân: PUT /api/users/me
  static Future<JsonMap> updateMyProfile({
    required String fullName,
    String? phoneNumber,
    String? dob,
    bool? gender,
  }) async {
    final urls = _candidateBaseUrls();
    for (var i = 0; i < urls.length; i++) {
      final target = '${urls[i]}/me';
      try {
        final payload = <String, dynamic>{
          'fullName': fullName.trim(),
          if (phoneNumber != null) 'phoneNumber': phoneNumber.trim(),
          if (dob != null) 'dob': dob.trim(),
          if (gender != null) 'gender': gender,
        };

        final response = await http
            .put(
          Uri.parse(target),
          headers: _authHeaders(),
          body: jsonEncode(payload),
        )
            .timeout(const Duration(seconds: 12));

        _activeBaseUrl = urls[i];
        final decoded = jsonDecode(utf8.decode(response.bodyBytes));
        final JsonMap body = decoded is JsonMap ? decoded : {};

        if (response.statusCode >= 200 && response.statusCode < 300) {
          final data = body['data'];
          if (data is JsonMap) {
            AuthService.updateCachedUser(data);
          }
          return {
            'success': true,
            'message': body['message'] ?? 'Cập nhật thông tin thành công!',
            'data': data,
          };
        }
        return {
          'success': false,
          'message': body['message'] ?? 'Cập nhật thất bại (${response.statusCode})',
        };
      } on SocketException {
        if (i < urls.length - 1) continue;
        return {
          'success': false,
          'message': 'Không kết nối được tới máy chủ.',
        };
      } catch (e) {
        return {'success': false, 'message': 'Lỗi cập nhật thông tin: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }

  /// 2. Upload ảnh đại diện: POST /api/users/me/avatar
  static Future<JsonMap> uploadAvatar(File imageFile) async {
    final urls = _candidateBaseUrls();
    for (var i = 0; i < urls.length; i++) {
      final target = '${urls[i]}/me/avatar';
      try {
        final request = http.MultipartRequest('POST', Uri.parse(target));
        request.headers.addAll(_authHeaders(isJson: false));
        request.files.add(
          await http.MultipartFile.fromPath('avatar', imageFile.path),
        );

        final streamed = await request.send().timeout(const Duration(seconds: 20));
        final response = await http.Response.fromStream(streamed);

        _activeBaseUrl = urls[i];
        final rawText = utf8.decode(response.bodyBytes);
        JsonMap body = {};
        try {
          final decoded = jsonDecode(rawText);
          if (decoded is JsonMap) body = decoded;
        } catch (_) {
          return {
            'success': false,
            'message': 'Lỗi máy chủ (${response.statusCode}) khi xử lý file ảnh.',
          };
        }

        if (response.statusCode >= 200 && response.statusCode < 300) {
          final data = body['data'];
          if (data is JsonMap) {
            AuthService.updateCachedUser(data);
          }
          return {
            'success': true,
            'message': body['message'] ?? 'Cập nhật ảnh đại diện thành công!',
            'data': data,
          };
        }
        return {
          'success': false,
          'message': body['message'] ?? 'Tải ảnh thất bại (${response.statusCode})',
        };
      } on SocketException {
        if (i < urls.length - 1) continue;
        return {
          'success': false,
          'message': 'Không kết nối được tới máy chủ để tải ảnh.',
        };
      } catch (e) {
        return {'success': false, 'message': 'Lỗi tải ảnh: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }

  /// 3. Đổi mật khẩu: PUT /api/users/change-password
  static Future<JsonMap> changePassword({
    required String oldPassword,
    required String newPassword,
  }) async {
    final urls = _candidateBaseUrls();
    for (var i = 0; i < urls.length; i++) {
      final target = '${urls[i]}/change-password';
      try {
        final response = await http
            .put(
          Uri.parse(target),
          headers: _authHeaders(),
          body: jsonEncode({
            'oldPassword': oldPassword,
            'newPassword': newPassword,
          }),
        )
            .timeout(const Duration(seconds: 12));

        _activeBaseUrl = urls[i];
        final decoded = jsonDecode(utf8.decode(response.bodyBytes));
        final JsonMap body = decoded is JsonMap ? decoded : {};

        if (response.statusCode >= 200 && response.statusCode < 300) {
          return {
            'success': true,
            'message': body['message'] ?? 'Đổi mật khẩu thành công!',
          };
        }
        return {
          'success': false,
          'message': body['message'] ?? 'Đổi mật khẩu thất bại (${response.statusCode})',
        };
      } on SocketException {
        if (i < urls.length - 1) continue;
        return {
          'success': false,
          'message': 'Không kết nối được tới máy chủ.',
        };
      } catch (e) {
        return {'success': false, 'message': 'Lỗi đổi mật khẩu: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }
}