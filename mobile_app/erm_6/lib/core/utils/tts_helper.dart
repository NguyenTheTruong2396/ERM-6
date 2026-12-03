import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';

class TtsHelper {
  final FlutterTts _tts = FlutterTts();
  bool _initialized = false;
  bool _hasViVoice = false;
  String _enLang = 'en-US';
  Map<String, String>? _enVoice;
  Map<String, String>? _viVoice;
  String _currentLang = '';

  static final RegExp _viDiacritics = RegExp(
    r'[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]',
  );

  static const Map<String, String> _vietnameseNamesInEnglish = {
    'Viet Nam': 'Vee-et Nahm',
    'Vietnam': 'Vee-et Nahm',
    'Ha Noi': 'Hah Noy',
    'Hanoi': 'Hah Noy',
    'Ho Chi Minh': 'Ho Chee Ming',
    'Hoi An': 'Hoy Ahn',
    'Da Nang': 'Dah Nahng',
    'Bac Ninh': 'Bahk Ning',
    'An Son': 'Ahn Sun',
    'Ba Na': 'Bah Nah',
    'Ha Long': 'Hah Lawng',
    'Mui Ne': 'Moo-ee Neh',
    'Thuc Anh': 'Took Ahn',
    'Nguyet': 'New-yet',
    'Phuong': 'Fuh-ung',
    'Phuc': 'Fook',
    'Duong': 'Zuh-ung',
    'Cuong': 'Kuh-ung',
    'Phong': 'Fong',
    'Khanh': 'Kahng',
    'Quang': 'Kwahng',
    'Quan': 'Kwahn',
    'Dung': 'Zoong',
    'Ngoc': 'Ngawk',
    'Linh': 'Ling',
    'Thao': 'Tow',
    'Chau': 'Cho',
    'Khang': 'Kahng',
    'Trang': 'Chahng',
    'Tuan': 'Twahn',
    'Binh': 'Bing',
    'Minh': 'Ming',
    'Hung': 'Hoong',
    'Huy': 'Hwee',
    'Duy': 'Zwee',
    'Nam': 'Nahm',
    'Mai': 'My',
    'Nga': 'Ngah',
    'Hoa': 'Hwah',
    'Lan': 'Lahn',
    'Anh': 'Ahn',
    'Vy': 'Vee',
    'Mi': 'Mee',
  };

  void setCompletionHandler(VoidCallback handler) {
    _tts.setCompletionHandler(handler);
  }

  Future<void> ensureInitialized() async {
    if (_initialized) return;
    _initialized = true;

    await _tts.setSpeechRate(0.45);
    await _tts.setVolume(1.0);
    await _tts.setPitch(1.0);

    try {
      final enUsAvail = await _tts.isLanguageAvailable('en-US') == true;
      final enGbAvail = await _tts.isLanguageAvailable('en-GB') == true;
      _enLang = enUsAvail ? 'en-US' : (enGbAvail ? 'en-GB' : 'en');
      _hasViVoice = await _tts.isLanguageAvailable('vi-VN') == true;

      final rawVoices = await _tts.getVoices;
      if (rawVoices is List) {
        for (final v in rawVoices) {
          if (v is! Map) continue;
          final name = (v['name'] ?? '').toString();
          final locale = (v['locale'] ?? '').toString().toLowerCase();
          if (name.isEmpty || locale.isEmpty) continue;

          if (_enVoice == null &&
              (locale == 'en-us' || locale == 'en_us' || locale.startsWith('en-'))) {
            _enVoice = {'name': name, 'locale': v['locale'].toString()};
          }
          if (_viVoice == null && (locale == 'vi-vn' || locale == 'vi_vn' || locale.startsWith('vi'))) {
            _viVoice = {'name': name, 'locale': v['locale'].toString()};
          }
        }
      }
    } catch (_) {}

    await _applyEnglishVoice();
  }

  Future<void> _applyEnglishVoice() async {
    if (_currentLang == _enLang) return;
    _currentLang = _enLang;
    await _tts.setLanguage(_enLang);
    if (_enVoice != null) {
      try {
        await _tts.setVoice(_enVoice!);
      } catch (_) {}
    }
  }

  Future<void> _applyVietnameseVoice() async {
    if (!_hasViVoice) {
      await _applyEnglishVoice();
      return;
    }
    if (_currentLang == 'vi-VN') return;
    _currentLang = 'vi-VN';
    await _tts.setLanguage('vi-VN');
    if (_viVoice != null) {
      try {
        await _tts.setVoice(_viVoice!);
      } catch (_) {}
    }
  }

  String _prepareEnglishText(String raw) {
    // Bỏ chú thích tiếng Việt trong ngoặc nếu có
    var text = raw.replaceAllMapped(RegExp(r'\(([^)]*)\)'), (m) {
      final inner = m.group(1) ?? '';
      return _viDiacritics.hasMatch(inner) ? '' : m.group(0)!;
    });

    // Thay dấu hai chấm sau tên người nói thành dấu chấm ngắt nhịp tự nhiên
    text = text.replaceAll(':', '. ');

    // Thay chỗ trống _______ bằng khoảng ngắt tự nhiên
    text = text.replaceAll(RegExp(r'_{2,}'), ', blank, ');

    // Chuẩn hóa phát âm tên riêng tiếng Việt khi đọc bằng giọng en-US
    _vietnameseNamesInEnglish.forEach((vn, phonetic) {
      text = text.replaceAll(
        RegExp('\\b${RegExp.escape(vn)}\\b', caseSensitive: false),
        phonetic,
      );
    });

    return text.replaceAll(RegExp(r'\s+'), ' ').trim();
  }

  Future<void> speak(String rawText) async {
    final clean = rawText.trim();
    if (clean.isEmpty) return;

    await ensureInitialized();
    await _tts.stop();

    if (_viDiacritics.hasMatch(clean)) {
      await _applyVietnameseVoice();
      await _tts.speak(clean);
    } else {
      await _applyEnglishVoice();
      final prepared = _prepareEnglishText(clean);
      if (prepared.isNotEmpty) {
        await _tts.speak(prepared);
      }
    }
  }

  Future<void> stop() async {
    await _tts.stop();
  }
}
