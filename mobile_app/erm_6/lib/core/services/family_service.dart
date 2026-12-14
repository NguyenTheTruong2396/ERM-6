import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../constants/api_endpoints.dart';
import 'auth_service.dart';

class FamilyService {
  static const String _envFamilyUrl = String.fromEnvironment('FAMILY_API_URL');
  static const String _localBaseUrl = '${ApiEndpoints.localHost}${ApiEndpoints.family}';
  static const String _emulatorBaseUrl = '${ApiEndpoints.emulatorHost}${ApiEndpoints.family}';

  static String? _activeBaseUrl;

  static List<String> _candidateBaseUrls() {
    if (_envFamilyUrl.isNotEmpty) return [_envFamilyUrl];
    if (_activeBaseUrl != null) return [_activeBaseUrl!];
    if (Platform.isAndroid) {
      return [_localBaseUrl, _emulatorBaseUrl];
    }
    return [_localBaseUrl];
  }

  static Map<String, String> _authHeaders() {
    final token = AuthService.currentToken ?? '';
    return {
      'Content-Type': 'application/json',
      if (token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  static Future<JsonMap> _get(String path) async {
    final urls = _candidateBaseUrls();
    for (var i = 0; i < urls.length; i++) {
      final target = '${urls[i]}$path';
      try {
        final response = await http
            .get(Uri.parse(target), headers: _authHeaders())
            .timeout(const Duration(seconds: 12));

        _activeBaseUrl = urls[i];
        final decoded = jsonDecode(utf8.decode(response.bodyBytes));
        final JsonMap body = decoded is JsonMap ? decoded : {};

        if (response.statusCode >= 200 && response.statusCode < 300) {
          return {
            'success': true,
            'message': body['message'] ?? 'Thành công',
            'data': body['data'] ?? [],
          };
        }
        return {
          'success': false,
          'message': body['message'] ?? 'Lỗi tải dữ liệu (${response.statusCode})',
        };
      } on SocketException {
        if (i < urls.length - 1) continue;
        return {
          'success': false,
          'message': 'Không kết nối được tới máy chủ. Kiểm tra Backend đang chạy cổng 5000.',
        };
      } catch (e) {
        return {'success': false, 'message': 'Lỗi kết nối: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }

  /// 1. Phụ huynh lấy danh sách học sinh đã liên kết: GET /api/family/my-children
  static Future<JsonMap> getMyChildren() async {
    return _get('/my-children');
  }

  /// 2. Học sinh lấy danh sách phụ huynh đã liên kết: GET /api/family/my-parents
  static Future<JsonMap> getMyParents() async {
    return _get('/my-parents');
  }
}