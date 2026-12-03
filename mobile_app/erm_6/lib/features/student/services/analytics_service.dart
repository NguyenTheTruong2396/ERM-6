import '../../../core/constants/api_endpoints.dart';
import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';

class StudentAnalyticsService {
  static const String _envUrl = String.fromEnvironment('ANALYTICS_API_URL');

  /// GET /api/analytics/my-knowledge - Theo dõi năng lực KC, lỗ hổng kiến thức & thống kê học tập
  static Future<JsonMap> getMyKnowledge() {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: ApiEndpoints.analytics,
      path: '/my-knowledge',
      envOverride: _envUrl,
    );
  }
}
