import '../../../core/constants/api_endpoints.dart';
import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';

class SubmissionService {
  static const String _envUrl = String.fromEnvironment('SUBMISSIONS_API_URL');

  /// 1. POST /api/submissions - Nộp bài, chấm điểm và tạo lộ trình AI
  static Future<JsonMap> submitExam({
    required int examId,
    required int timeSpentSeconds,
    required List<JsonMap> answers,
  }) {
    return ApiClient.request(
      method: 'POST',
      modulePrefix: ApiEndpoints.submissions,
      path: '',
      envOverride: _envUrl,
      timeoutSec: 45,
      timeoutMessage: 'Hệ thống chấm điểm và AI phản hồi quá hạn, vui lòng thử lại.',
      body: {
        'examId': examId,
        'timeSpentSeconds': timeSpentSeconds,
        'answers': answers,
      },
    );
  }

  /// 2. GET /api/submissions/history - Lấy danh sách lịch sử bài kiểm tra đã nộp
  static Future<JsonMap> getHistory() {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: ApiEndpoints.submissions,
      path: '/history',
      envOverride: _envUrl,
    );
  }

  /// 3. GET /api/submissions/history/:historyId - Chi tiết đáp án & giải thích của 1 lần nộp bài
  static Future<JsonMap> getHistoryDetail(int historyId) {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: ApiEndpoints.submissions,
      path: '/history/$historyId',
      envOverride: _envUrl,
    );
  }
}
