import '../../../core/constants/api_endpoints.dart';
import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';

class SpeechAiService {
  static const String _envUrl = String.fromEnvironment('SPEECH_AI_API_URL');

  /// POST /api/speech_ai/evaluate - Chấm điểm phát âm từ vựng bằng Whisper + Qwen AI
  static Future<JsonMap> evaluatePronunciation({
    required int vocabId,
    required String audioFilePath,
  }) {
    return ApiClient.postMultipart(
      modulePrefix: ApiEndpoints.speechAi,
      path: '/evaluate',
      fileField: 'audio',
      filePath: audioFilePath,
      fields: {'vocabId': vocabId.toString()},
      envOverride: _envUrl,
      timeoutSec: 40,
    );
  }
}
