import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/widgets.dart';
import 'package:http/http.dart' as http;
import '../constants/api_endpoints.dart';
import '../network/api_client.dart';
import 'auth_service.dart';

class _DomainListener {
  final Set<String> domains;
  final VoidCallback callback;
  Timer? debounceTimer;

  _DomainListener({required this.domains, required this.callback});
}

class _RealtimeLifecycleObserver with WidgetsBindingObserver {
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      RealtimeService._isForeground = true;
      final token = AuthService.currentToken;
      if (token != null && token.isNotEmpty) {
        RealtimeService.ensureConnected();
        RealtimeService._syncPollTimer();
        RealtimeService.notify(['all']);
      }
    } else if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.inactive ||
        state == AppLifecycleState.detached) {
      RealtimeService._isForeground = false;
      RealtimeService._pollTimer?.cancel();
      RealtimeService._pollTimer = null;
    }
  }
}

class RealtimeService {
  static http.Client? _client;
  static StreamSubscription<String>? _lineSub;
  static Timer? _reconnectTimer;
  static Timer? _pollTimer;
  static String? _activeToken;
  static bool _connecting = false;
  static bool _isForeground = true;
  static bool _observerRegistered = false;
  static final _RealtimeLifecycleObserver _lifecycleObserver = _RealtimeLifecycleObserver();
  static final Set<_DomainListener> _listeners = {};

  static List<String> _candidateOrigins() {
    final origins = <String>{};
    origins.add(ApiClient.serverOrigin);
    origins.add(ApiEndpoints.localHost.replaceFirst(RegExp(r'/api/?$'), ''));
    if (Platform.isAndroid) {
      origins.add(ApiEndpoints.emulatorHost.replaceFirst(RegExp(r'/api/?$'), ''));
    }
    return origins.toList();
  }

  static void _ensureObserver() {
    if (_observerRegistered) return;
    _observerRegistered = true;
    try {
      WidgetsBinding.instance.addObserver(_lifecycleObserver);
    } catch (_) {}
  }

  static void _syncPollTimer() {
    final token = AuthService.currentToken;
    if (!_isForeground || _listeners.isEmpty || token == null || token.isEmpty) {
      _pollTimer?.cancel();
      _pollTimer = null;
      return;
    }
    if (_pollTimer != null && _pollTimer!.isActive) return;
    _pollTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      final t = AuthService.currentToken;
      if (!_isForeground || _listeners.isEmpty || t == null || t.isEmpty) {
        _pollTimer?.cancel();
        _pollTimer = null;
        return;
      }
      ensureConnected();
      notify(['all']);
    });
  }

  static void ensureConnected() {
    _ensureObserver();
    final token = AuthService.currentToken;
    if (token == null || token.isEmpty) {
      disconnect();
      return;
    }
    _syncPollTimer();
    if (_activeToken == token && (_lineSub != null || _connecting)) {
      return;
    }
    disconnect();
    _activeToken = token;
    _syncPollTimer();
    unawaited(_connectLoop(token));
  }

  static Future<void> _connectLoop(String token) async {
    if (_connecting) return;
    _connecting = true;

    final origins = _candidateOrigins();
    for (final origin in origins) {
      if (_activeToken != token || AuthService.currentToken != token) {
        _connecting = false;
        return;
      }

      final client = http.Client();
      _client = client;
      try {
        final uri = Uri.parse('$origin/api/realtime/stream');
        final req = http.Request('GET', uri);
        req.headers['Authorization'] = 'Bearer $token';
        req.headers['Accept'] = 'text/event-stream';
        req.headers['Cache-Control'] = 'no-cache';

        final streamed = await client.send(req).timeout(const Duration(seconds: 12));
        if (streamed.statusCode != 200) {
          client.close();
          if (_client == client) _client = null;
          if (streamed.statusCode == 401) {
            _connecting = false;
            return;
          }
          continue;
        }

        _connecting = false;
        final lines = streamed.stream
            .transform(utf8.decoder)
            .transform(const LineSplitter());

        _lineSub = lines.listen(
          (line) {
            if (!line.startsWith('data:')) return;
            final raw = line.substring(5).trim();
            if (raw.isEmpty) return;
            try {
              final decoded = jsonDecode(raw);
              if (decoded is Map && decoded['type'] == 'invalidate') {
                final rawDomains = decoded['domains'];
                final domains = rawDomains is List
                    ? rawDomains.map((e) => e.toString()).toList()
                    : <String>['all'];
                notify(domains);
              }
            } catch (_) {}
          },
          onError: (_) {
            _handleDisconnected(token);
          },
          onDone: () {
            _handleDisconnected(token);
          },
          cancelOnError: true,
        );
        return;
      } catch (_) {
        client.close();
        if (_client == client) _client = null;
      }
    }

    _connecting = false;
    _scheduleReconnect(token);
  }

  static void _handleDisconnected(String expectedToken) {
    _lineSub = null;
    _client?.close();
    _client = null;
    _connecting = false;
    _scheduleReconnect(expectedToken);
  }

  static void _scheduleReconnect(String expectedToken) {
    _reconnectTimer?.cancel();
    if (_activeToken != expectedToken || AuthService.currentToken != expectedToken) {
      return;
    }
    _reconnectTimer = Timer(const Duration(seconds: 3), () {
      _reconnectTimer = null;
      if (AuthService.currentToken == expectedToken && expectedToken.isNotEmpty) {
        _activeToken = null;
        ensureConnected();
      }
    });
  }

  static void disconnect() {
    _pollTimer?.cancel();
    _pollTimer = null;
    _reconnectTimer?.cancel();
    _reconnectTimer = null;
    _lineSub?.cancel();
    _lineSub = null;
    _client?.close();
    _client = null;
    _connecting = false;
    _activeToken = null;
  }

  static void notify(List<String> domains) {
    final incoming = domains.map((d) => d.toLowerCase()).toSet();
    final isAll = incoming.contains('all');

    for (final entry in _listeners.toList()) {
      final matches = isAll ||
          entry.domains.contains('all') ||
          entry.domains.any(incoming.contains);
      if (!matches) continue;

      entry.debounceTimer?.cancel();
      entry.debounceTimer = Timer(const Duration(milliseconds: 220), () {
        entry.debounceTimer = null;
        entry.callback();
      });
    }
  }

  static VoidCallback subscribe(List<String> domains, VoidCallback callback) {
    final entry = _DomainListener(
      domains: domains.map((d) => d.toLowerCase()).toSet(),
      callback: callback,
    );
    _listeners.add(entry);
    ensureConnected();
    return () {
      entry.debounceTimer?.cancel();
      _listeners.remove(entry);
      _syncPollTimer();
    };
  }
}
