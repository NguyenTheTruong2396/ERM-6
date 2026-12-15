import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../../../core/constants/api_endpoints.dart';
import '../../../core/services/auth_service.dart';

class StudentTestService {
  static const String _envUrl = String.fromEnvironment('TESTS_API_URL');
  static const String _localBaseUrl = '${ApiEndpoints.localHost}${ApiEndpoints.tests}';
  static const String _emulatorBaseUrl = '${ApiEndpoints.emulatorHost}${ApiEndpoints.tests}';

  static String? _activeBaseUrl;

  static List<String> _candidateBaseUrls() {
    if (_envUrl.isNotEmpty) return [_envUrl];
    if (_activeBaseUrl != null) return [_activeBaseUrl!];
    if (Platform.isAndroid) {
      return [_localBaseUrl, _emulatorBaseUrl];
    }
    return [_localBaseUrl];
  }

  static Map<String, String> _headers() {
    final token = AuthService.currentToken ?? '';
    return {
      'Content-Type': 'application/json',
      if (token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  static Future<JsonMap> _request(String method, String path, {JsonMap? body}) async {
    final urls = _candidateBaseUrls();
    for (var i = 0; i < urls.length; i++) {
      try {
        final uri = Uri.parse('${urls[i]}$path');
        late http.Response res;
        if (method == 'POST') {
          res = await http
              .post(uri, headers: _headers(), body: jsonEncode(body ?? {}))
              .timeout(const Duration(seconds: 15));
        } else {
          res = await http.get(uri, headers: _headers()).timeout(const Duration(seconds: 15));
        }

        _activeBaseUrl = urls[i];
        final decoded = jsonDecode(utf8.decode(res.bodyBytes));
        final JsonMap data = decoded is JsonMap ? decoded : {};

        if (res.statusCode >= 200 && res.statusCode < 300) {
          return {
            'success': true,
            'message': data['message'] ?? 'Thành công',
            'data': data['data'],
          };
        }
        return {
          'success': false,
          'statusCode': res.statusCode,
          'message': data['message'] ?? 'Lỗi máy chủ (${res.statusCode})',
        };
      } on SocketException {
        if (i < urls.length - 1) continue;
        return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
      } catch (e) {
        return {'success': false, 'message': 'Lỗi kết nối: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }

  /// 1. GET /api/tests/milestones
  static Future<JsonMap> getMilestones() => _request('GET', '/milestones');

  /// 2. POST /api/tests/generate
  static Future<JsonMap> generateTest(String milestoneCode) =>
      _request('POST', '/generate', body: {'milestoneCode': milestoneCode});

  /// 3. GET /api/tests/:examId
  static Future<JsonMap> getTestPaper(int examId) => _request('GET', '/$examId');

  /// 4. GET /api/tests/:examId/answers
  static Future<JsonMap> getAnswerKey(int examId) => _request('GET', '/$examId/answers');
}