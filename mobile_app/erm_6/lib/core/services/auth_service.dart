import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import '../constants/api_endpoints.dart';
import 'realtime_service.dart';

typedef JsonMap = Map<String, dynamic>;

class AuthService {
  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const String baseUrl = _envBaseUrl != ''
      ? _envBaseUrl
      : '${ApiEndpoints.localHost}${ApiEndpoints.auth}';
  static const String _emulatorBaseUrl = '${ApiEndpoints.emulatorHost}${ApiEndpoints.auth}';
  static String? _cachedGoogleClientId;

  static const MethodChannel _browserChannel = MethodChannel('erm6/browser');

  static String? _currentToken;
  static JsonMap? _currentUser;

  /// Bộ phát tín hiệu realtime mỗi khi thông tin user (tên, avatar...) thay đổi
  static final ValueNotifier<JsonMap?> userNotifier = ValueNotifier<JsonMap?>(null);

  static String? get currentToken => _currentToken;
  static JsonMap? get currentUser => _currentUser;

  /// 1. Đăng ký tài khoản cá nhân (Gửi OTP về Gmail)
  static Future<JsonMap> register({
    required String fullName,
    required String email,
    required String password,
  }) async {
    return _post('/register', {
      'fullName': fullName,
      'email': email,
      'password': password,
      'roleId': 3,
    });
  }

  /// 2. Xác thực mã OTP đăng ký qua Gmail
  static Future<JsonMap> verifyRegister({
    required String email,
    required String otp,
  }) async {
    return _post('/verify-register', {
      'email': email,
      'otp': otp,
      'otpCode': otp,
    });
  }

  /// 3. Đăng nhập Email + Mật khẩu (Học sinh tại trường & Cá nhân)
  static Future<JsonMap> loginWithEmail({
    required String email,
    required String password,
    String? loginType,
  }) async {
    final res = await _post('/login', {
      'email': email,
      'password': password,
      if (loginType != null) 'loginType': loginType,
    });

    if (res['success'] == true) {
      _saveSession(res);
    }
    return res;
  }

  /// 4. Phụ huynh: Gửi mã OTP về số điện thoại
  static Future<JsonMap> sendParentOtp({
    required String phoneNumber,
  }) async {
    return _post('/parent/send-otp', {
      'phoneNumber': phoneNumber,
      'phone': phoneNumber,
    });
  }

  /// 5. Phụ huynh: Xác thực OTP để đăng nhập
  static Future<JsonMap> verifyParentOtp({
    required String phoneNumber,
    required String otp,
  }) async {
    final res = await _post('/parent/verify-otp', {
      'phoneNumber': phoneNumber,
      'phone': phoneNumber,
      'otp': otp,
      'otpCode': otp,
    });

    if (res['success'] == true) {
      _saveSession(res);
    }
    return res;
  }

  static Future<String?> _fetchGoogleClientId() async {
    if (_cachedGoogleClientId != null && _cachedGoogleClientId!.isNotEmpty) {
      return _cachedGoogleClientId;
    }
    for (final base in _candidateBaseUrls()) {
      try {
        final response = await http
            .get(Uri.parse('$base/google-config'))
            .timeout(const Duration(seconds: 8));
        if (response.statusCode >= 200 && response.statusCode < 300) {
          final decoded = jsonDecode(utf8.decode(response.bodyBytes));
          if (decoded is JsonMap && decoded['data'] is JsonMap) {
            final cid = (decoded['data']['clientId'] ?? '').toString().trim();
            if (cid.isNotEmpty) {
              _cachedGoogleClientId = cid;
              return cid;
            }
          }
        }
      } catch (_) {}
    }
    return null;
  }

  /// 6. Đăng nhập Google thuần Dart (lấy Client ID từ Backend .env)
  static Future<JsonMap> loginWithGoogle() async {
    HttpServer? server;
    try {
      final clientId = await _fetchGoogleClientId();
      if (clientId == null || clientId.isEmpty) {
        return {
          'success': false,
          'message': 'Không lấy được GOOGLE_CLIENT_ID từ máy chủ Backend.',
        };
      }

      server = await HttpServer.bind(InternetAddress.loopbackIPv4, 8080, shared: true);
      final redirectUri = 'http://localhost:8080/callback';
      final nonce = Random().nextInt(999999999).toString();

      final authUri = Uri.https('accounts.google.com', '/o/oauth2/v2/auth', {
        'client_id': clientId,
        'redirect_uri': redirectUri,
        'response_type': 'id_token',
        'scope': 'openid email profile',
        'nonce': nonce,
        'prompt': 'select_account',
      });

      await _browserChannel.invokeMethod('openUrl', {'url': authUri.toString()});

      final completer = Completer<String?>();
      server.listen((HttpRequest request) async {
        if (request.uri.queryParameters.containsKey('id_token')) {
          final token = request.uri.queryParameters['id_token'];
          request.response
            ..statusCode = HttpStatus.ok
            ..headers.contentType = ContentType.html
            ..write('''
              <!DOCTYPE html>
              <html>
              <head><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
              <body style="font-family:sans-serif;text-align:center;padding-top:80px;">
                <h2 style="color:#1D54E8;">Đăng nhập Google thành công!</h2>
                <p style="color:#475569;">Đang quay lại ứng dụng ERM-6...</p>
                <a id="openApp" href="erm6://oauth"
                   style="display:inline-block;margin-top:16px;padding:12px 24px;background:#1D54E8;color:#fff;text-decoration:none;border-radius:12px;font-weight:bold;">
                  Mở lại ERM-6 ngay
                </a>
                <script>
                  setTimeout(function() {
                    window.location.href = document.getElementById('openApp').href;
                  }, 300);
                </script>
              </body>
              </html>
            ''');
          await request.response.close();
          if (!completer.isCompleted) completer.complete(token);
        } else if (request.uri.queryParameters.containsKey('error')) {
          request.response
            ..statusCode = HttpStatus.ok
            ..headers.contentType = ContentType.html
            ..write('<html><body><h3>Đăng nhập bị hủy.</h3></body></html>');
          await request.response.close();
          if (!completer.isCompleted) completer.complete(null);
        } else {
          request.response
            ..statusCode = HttpStatus.ok
            ..headers.contentType = ContentType.html
            ..write('''
              <html><body><script>
                const hash = window.location.hash.substring(1);
                if (hash) {
                  window.location.replace('/?' + hash);
                } else {
                  document.body.innerHTML = 'Đang xác thực...';
                }
              </script></body></html>
            ''');
          await request.response.close();
        }
      });

      final idToken = await completer.future.timeout(
        const Duration(minutes: 2),
        onTimeout: () => null,
      );
      await server.close(force: true);

      if (idToken == null || idToken.isEmpty) {
        return {
          'success': false,
          'message': 'Chưa nhận được xác nhận từ Google hoặc đã hết thời gian.',
        };
      }

      final res = await _post('/google', {
        'idToken': idToken,
        'token': idToken,
      });

      if (res['success'] == true) {
        _saveSession(res);
      }
      return res;
    } catch (e) {
      await server?.close(force: true);
      return {
        'success': false,
        'message': 'Lỗi đăng nhập Google: $e',
      };
    }
  }

  static List<String> _candidateBaseUrls() {
    if (_envBaseUrl.isNotEmpty) return [_envBaseUrl];
    if (Platform.isAndroid) {
      return [baseUrl, _emulatorBaseUrl];
    }
    return [baseUrl];
  }

  static Future<JsonMap> _post(
      String path,
      JsonMap body, {
        Map<String, String>? extraHeaders,
      }) async {
    final urls = _candidateBaseUrls();
    Object? lastError;

    for (var i = 0; i < urls.length; i++) {
      final targetUrl = '${urls[i]}$path';
      try {
        final response = await http
            .post(
          Uri.parse(targetUrl),
          headers: {
            'Content-Type': 'application/json',
            ...?extraHeaders,
          },
          body: jsonEncode(body),
        )
            .timeout(const Duration(seconds: 12));

        final decoded = jsonDecode(utf8.decode(response.bodyBytes));
        print('API $path [${response.statusCode}]: $decoded');
        final JsonMap data = decoded is JsonMap ? decoded : {'data': decoded};

        if (response.statusCode >= 200 && response.statusCode < 300) {
          return {
            'success': data['success'] ?? true,
            'message': data['message'] ?? 'Thành công',
            'data': data['data'] ?? data,
          };
        }
        return {
          'success': false,
          'message': data['message'] ?? 'Lỗi từ máy chủ (${response.statusCode})',
        };
      } on SocketException catch (e) {
        lastError = e;
        if (i < urls.length - 1) continue;
        return {
          'success': false,
          'message':
          'Không kết nối được tới máy chủ. Hãy kiểm tra Backend đang chạy ở cổng 5000 (hoặc adb reverse / IP LAN nếu dùng điện thoại thật).',
        };
      } on TimeoutException catch (e) {
        return {
          'success': false,
          'message': 'Kết nối tới máy chủ quá hạn (timeout). Kiểm tra lại mạng hoặc Backend.',
        };
      } on FormatException catch (e) {
        return {
          'success': false,
          'message': 'Máy chủ trả về dữ liệu không hợp lệ (không phải JSON).',
        };
      } catch (e) {
        lastError = e;
        return {
          'success': false,
          'message': 'Lỗi kết nối máy chủ: $e',
        };
      }
    }

    return {
      'success': false,
      'message': 'Không kết nối được tới máy chủ: $lastError',
    };
  }

  static void _saveSession(JsonMap res) {
    final rawData = res['data'];
    final JsonMap payload = rawData is JsonMap ? rawData : res;
    final token = payload['token'] ?? payload['accessToken'];
    final user = payload['user'];

    if (token != null) {
      _currentToken = token.toString();
      RealtimeService.ensureConnected();
    }
    if (user is JsonMap) {
      _currentUser = Map<String, dynamic>.from(user);
      userNotifier.value = Map<String, dynamic>.from(_currentUser!);
    }
  }

  static Future<void> logout() async {
    final token = _currentToken;
    RealtimeService.disconnect();
    _currentToken = null;
    _currentUser = null;
    userNotifier.value = null;

    if (token == null || token.isEmpty) return;

    try {
      await _post(
        '/logout',
        {},
        extraHeaders: {'Authorization': 'Bearer $token'},
      );
    } catch (_) {}
  }

  static void updateCachedUser(JsonMap updatedUser) {
    _currentUser = {
      ...?_currentUser,
      ...updatedUser,
    };
    userNotifier.value = Map<String, dynamic>.from(_currentUser!);
  }
}