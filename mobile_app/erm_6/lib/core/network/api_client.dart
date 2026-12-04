import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../constants/api_endpoints.dart';
import '../services/auth_service.dart';

class ApiClient {
  static const String _envApiRoot = String.fromEnvironment('API_ROOT_URL');
  static String? _activeApiRoot;

  static String get serverOrigin {
    final root = _activeApiRoot ?? (_envApiRoot.isNotEmpty ? _envApiRoot : ApiEndpoints.localHost);
    return root.replaceFirst(RegExp(r'/api/?$'), '');
  }

  static List<String> _candidateRoots(String? envOverride) {
    if (envOverride != null && envOverride.isNotEmpty) return [envOverride];
    if (_envApiRoot.isNotEmpty) return [_envApiRoot];
    if (_activeApiRoot != null) return [_activeApiRoot!];
    if (Platform.isAndroid) {
      return [ApiEndpoints.localHost, ApiEndpoints.emulatorHost];
    }
    return [ApiEndpoints.localHost];
  }

  static Map<String, String> _headers({bool isJson = true}) {
    final token = AuthService.currentToken ?? '';
    return {
      if (isJson) 'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
      if (token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  static String _buildUrl(String root, String modulePrefix, String path, String? envOverride) {
    if (envOverride != null && envOverride.isNotEmpty) {
      return '$envOverride$path';
    }
    return '$root$modulePrefix$path';
  }

  static JsonMap _handleResponse(http.Response res) {
    final raw = utf8.decode(res.bodyBytes);
    JsonMap body = {};
    try {
      final decoded = jsonDecode(raw);
      if (decoded is JsonMap) body = decoded;
    } catch (_) {
      return {
        'success': false,
        'statusCode': res.statusCode,
        'message': 'Phản hồi máy chủ không hợp lệ (${res.statusCode}).',
      };
    }

    if (res.statusCode >= 200 && res.statusCode < 300) {
      return {
        'success': true,
        'message': body['message'] ?? 'Thành công',
        'data': body['data'],
      };
    }
    return {
      'success': false,
      'statusCode': res.statusCode,
      'message': body['message'] ?? 'Lỗi máy chủ (${res.statusCode})',
    };
  }

  static Future<JsonMap> request({
    required String method,
    required String modulePrefix,
    required String path,
    JsonMap? body,
    String? envOverride,
    int timeoutSec = 15,
    String timeoutMessage = 'Máy chủ phản hồi quá hạn, vui lòng thử lại.',
  }) async {
    final roots = _candidateRoots(envOverride);
    for (var i = 0; i < roots.length; i++) {
      final uri = Uri.parse(_buildUrl(roots[i], modulePrefix, path, envOverride));
      try {
        late http.Response res;
        final headers = _headers();
        final encoded = body != null ? jsonEncode(body) : null;

        switch (method.toUpperCase()) {
          case 'POST':
            res = await http
                .post(uri, headers: headers, body: encoded ?? '{}')
                .timeout(Duration(seconds: timeoutSec));
            break;
          case 'PUT':
            res = await http
                .put(uri, headers: headers, body: encoded ?? '{}')
                .timeout(Duration(seconds: timeoutSec));
            break;
          case 'PATCH':
            res = await http
                .patch(uri, headers: headers, body: encoded ?? '{}')
                .timeout(Duration(seconds: timeoutSec));
            break;
          case 'DELETE':
            res = await http
                .delete(uri, headers: headers, body: encoded)
                .timeout(Duration(seconds: timeoutSec));
            break;
          default:
            res = await http
                .get(uri, headers: headers)
                .timeout(Duration(seconds: timeoutSec));
        }

        if (envOverride == null || envOverride.isEmpty) {
          _activeApiRoot = roots[i];
        }
        return _handleResponse(res);
      } on SocketException {
        if (i < roots.length - 1) continue;
        return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
      } on TimeoutException {
        return {'success': false, 'message': timeoutMessage};
      } catch (e) {
        return {'success': false, 'message': 'Lỗi kết nối: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }

  static Future<JsonMap> postMultipart({
    required String modulePrefix,
    required String path,
    required String fileField,
    required String filePath,
    Map<String, String> fields = const {},
    String? envOverride,
    int timeoutSec = 30,
  }) async {
    final roots = _candidateRoots(envOverride);
    for (var i = 0; i < roots.length; i++) {
      final uri = Uri.parse(_buildUrl(roots[i], modulePrefix, path, envOverride));
      try {
        final req = http.MultipartRequest('POST', uri);
        req.headers.addAll(_headers(isJson: false));
        req.fields.addAll(fields);
        req.files.add(await http.MultipartFile.fromPath(fileField, filePath));

        final streamed = await req.send().timeout(Duration(seconds: timeoutSec));
        final res = await http.Response.fromStream(streamed);

        if (envOverride == null || envOverride.isEmpty) {
          _activeApiRoot = roots[i];
        }
        return _handleResponse(res);
      } on SocketException {
        if (i < roots.length - 1) continue;
        return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
      } on TimeoutException {
        return {'success': false, 'message': 'AI phản hồi quá hạn, vui lòng thử lại.'};
      } catch (e) {
        return {'success': false, 'message': 'Lỗi gửi dữ liệu: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }
}
