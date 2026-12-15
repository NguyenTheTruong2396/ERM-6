class ApiEndpoints {
  /// Cấu hình domain Backend tập trung cho toàn bộ App.
  /// Khi deploy, chỉ cần đổi `localOrigin` tại đây (hoặc truyền `--dart-define=API_ORIGIN=https://...`).
  static const String _envOrigin = String.fromEnvironment('API_ORIGIN');
  static const String localOrigin = _envOrigin != ''
      ? _envOrigin
      : 'http://127.0.0.1:5000';
  static const String emulatorOrigin = 'http://10.0.2.2:5000';

  static const String localHost = '$localOrigin/api';
  static const String emulatorHost = '$emulatorOrigin/api';

  static const String auth = '/auth';
  static const String users = '/users';
  static const String family = '/family';
  static const String lessonProgram = '/lesson_program';
  static const String tests = '/tests';
  static const String submissions = '/submissions';
  static const String roadmap = '/roadmap';
  static const String analytics = '/analytics';
  static const String speechAi = '/speech_ai';
  static const String classes = '/classes';
  static const String system = '/system';
}
