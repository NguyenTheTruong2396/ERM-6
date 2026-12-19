import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../../../core/constants/api_endpoints.dart';
import '../../../core/services/auth_service.dart';

class LessonService {
  static const String _envUrl = String.fromEnvironment('LESSON_API_URL');
  static const String _localBaseUrl = '${ApiEndpoints.localHost}${ApiEndpoints.lessonProgram}';
  static const String _emulatorBaseUrl = '${ApiEndpoints.emulatorHost}${ApiEndpoints.lessonProgram}';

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

  static Future<JsonMap> _get(String path) async {
    final urls = _candidateBaseUrls();
    for (var i = 0; i < urls.length; i++) {
      try {
        final res = await http
            .get(Uri.parse('${urls[i]}$path'), headers: _headers())
            .timeout(const Duration(seconds: 12));

        _activeBaseUrl = urls[i];
        final decoded = jsonDecode(utf8.decode(res.bodyBytes));
        final JsonMap body = decoded is JsonMap ? decoded : {};

        if (res.statusCode >= 200 && res.statusCode < 300) {
          return {'success': true, 'data': body['data']};
        }
        return {
          'success': false,
          'statusCode': res.statusCode,
          'message': body['message'] ?? 'Lỗi tải dữ liệu (${res.statusCode})',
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

  static Future<JsonMap> _post(String path, JsonMap payload, {int timeoutSec = 15}) async {
    final urls = _candidateBaseUrls();
    for (var i = 0; i < urls.length; i++) {
      try {
        final res = await http
            .post(
          Uri.parse('${urls[i]}$path'),
          headers: _headers(),
          body: jsonEncode(payload),
        )
            .timeout(Duration(seconds: timeoutSec));

        _activeBaseUrl = urls[i];
        final decoded = jsonDecode(utf8.decode(res.bodyBytes));
        final JsonMap body = decoded is JsonMap ? decoded : {};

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
          'message': body['message'] ?? 'Thao tác thất bại (${res.statusCode})',
        };
      } on SocketException {
        if (i < urls.length - 1) continue;
        return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
      } on TimeoutException {
        return {'success': false, 'message': 'AI phản hồi quá hạn, vui lòng thử lại.'};
      } catch (e) {
        return {'success': false, 'message': 'Lỗi kết nối: $e'};
      }
    }
    return {'success': false, 'message': 'Không kết nối được tới máy chủ.'};
  }

  /// 1. GET /api/lesson-program/units
  static Future<JsonMap> getUnits() => _get('/units');

  /// 2. GET /api/lesson_program/units/:unitId/lessons
  static Future<JsonMap> getLessonsByUnit(int unitId) => _get('/units/$unitId/lessons');

  /// 2b. GET /api/lesson_program/units/:unitId/grammar
  static Future<JsonMap> getGrammarByUnit(int unitId) => _get('/units/$unitId/grammar');

  /// 3. GET /api/lesson-program/lessons/:lessonId
  static Future<JsonMap> getLessonDetail(int lessonId) => _get('/lessons/$lessonId');

  /// 4. POST /api/lesson-program/lessons/:lessonId/progress
  static Future<JsonMap> updateProgress(int lessonId, int progressPercent) =>
      _post('/lessons/$lessonId/progress', {'progressPercent': progressPercent});

  /// 5. POST /api/lesson-program/lessons/:lessonId/writing-check
  static Future<JsonMap> checkWriting({
    required int lessonId,
    required String content,
    String? prompt,
  }) =>
      _post(
        '/lessons/$lessonId/writing-check',
        {
          'content': content,
          if (prompt != null && prompt.trim().isNotEmpty) 'prompt': prompt.trim(),
        },
        timeoutSec: 35,
      );

  /// 6. POST /api/lesson_program/lessons/:lessonId/hint
  static Future<JsonMap> getActivityHint({
    required int lessonId,
    int? activityNumber,
    String? activityType,
    String? instruction,
    String? questionText,
  }) =>
      _post(
        '/lessons/$lessonId/hint',
        {
          if (activityNumber != null) 'activityNumber': activityNumber,
          if (activityType != null && activityType.isNotEmpty) 'activityType': activityType,
          if (instruction != null && instruction.isNotEmpty) 'instruction': instruction,
          if (questionText != null && questionText.isNotEmpty) 'questionText': questionText,
        },
        timeoutSec: 12,
      );
}