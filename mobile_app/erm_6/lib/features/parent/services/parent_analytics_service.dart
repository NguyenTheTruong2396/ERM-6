import '../../../core/constants/api_endpoints.dart';
import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';

class ParentAnalyticsService {
  static Future<JsonMap> getChildAnalytics(String studentId) {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: ApiEndpoints.analytics,
      path: '/students/$studentId',
    );
  }

  static Future<JsonMap> getChildAiStudyPlan(String studentId) {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: '/ai',
      path: '/study-plan/$studentId',
      timeoutSec: 12,
    );
  }
}
