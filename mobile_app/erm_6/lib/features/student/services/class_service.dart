import '../../../core/constants/api_endpoints.dart';
import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';

class StudentClassService {
  static const String _envUrl = String.fromEnvironment('CLASSES_API_URL');

  /// GET /api/classes/my-class - Lấy thông tin lớp học hiện tại của học sinh
  static Future<JsonMap> getMyClass() {
    return ApiClient.request(
      method: 'GET',
      modulePrefix: ApiEndpoints.classes,
      path: '/my-class',
      envOverride: _envUrl,
    );
  }
}
