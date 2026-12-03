import '../../../core/constants/api_endpoints.dart';
import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';

class RoadmapService {
  static const String _envUrl = String.fromEnvironment('ROADMAP_API_URL');

  /// 1. GET /api/roadmap/me - Lấy danh sách lộ trình học tập cá nhân
  static Future<JsonMap> getMyRoadmap() {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: ApiEndpoints.roadmap,
      path: '/me',
      envOverride: _envUrl,
    );
  }

  /// 2. GET /api/roadmap/me/summary - Thống kê tổng quan lộ trình cá nhân
  static Future<JsonMap> getMySummary() {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: ApiEndpoints.roadmap,
      path: '/me/summary',
      envOverride: _envUrl,
    );
  }

  /// 3. GET /api/roadmap/me/:roadmapId - Chi tiết 1 mục lộ trình
  static Future<JsonMap> getMyDetail(int roadmapId) {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: ApiEndpoints.roadmap,
      path: '/me/$roadmapId',
      envOverride: _envUrl,
    );
  }

  /// 4. PATCH /api/roadmap/me/:roadmapId/status - Cập nhật trạng thái (IN_PROGRESS | COMPLETED)
  static Future<JsonMap> updateMyStatus({
    required int roadmapId,
    required String status,
  }) {
    return ApiClient.request(
      method: 'PATCH',
      modulePrefix: ApiEndpoints.roadmap,
      path: '/me/$roadmapId/status',
      envOverride: _envUrl,
      body: {'status': status},
    );
  }
}
