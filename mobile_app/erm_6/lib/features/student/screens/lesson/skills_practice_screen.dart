import 'dart:convert';
import 'dart:io';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/utils/tts_helper.dart';
import '../../services/lesson_service.dart';
import '../../services/speech_ai_service.dart';
import 'grammar_lesson_screen.dart';
import 'vocabulary_flashcard_screen.dart';

class SkillsPracticeScreen extends StatefulWidget {
  final int lessonId;
  final String unitTitle;

  const SkillsPracticeScreen({
    super.key,
    required this.lessonId,
    required this.unitTitle,
  });

  @override
  State<SkillsPracticeScreen> createState() => _SkillsPracticeScreenState();
}

class _SkillsPracticeScreenState extends State<SkillsPracticeScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  final TtsHelper _tts = TtsHelper();
  final AudioPlayer _audioPlayer = AudioPlayer();
  final AudioRecorder _audioRecorder = AudioRecorder();

  bool _isLoading = true;
  bool _isCompleting = false;
  String? _playingKey;
  Duration _audioPosition = Duration.zero;
  Duration _audioDuration = Duration.zero;
  String? _recordingWordKey;
  String? _evaluatingWordKey;
  bool _hasCompletedPractice = false;

  Map<String, dynamic> _lessonData = {};
  Map<String, dynamic> _contents = {};
  List _vocabList = [];
  List _grammarList = [];
  List _answerBook = [];

  final Map<String, TextEditingController> _textAnswers = {};
  final Map<String, String> _choiceAnswers = {};
  final Map<String, Set<String>> _multiChoiceAnswers = {};
  final Map<String, String> _dragAssignments = {};
  final Map<String, List<String>> _orderedTokens = {};
  final Map<String, String> _recordedWordPaths = {};
  final Map<String, int> _recordedWordScores = {};
  final Map<String, String> _recordedWordFeedback = {};
  String? _selectedDragToken;
  String? _selectedDragScope;

  @override
  void initState() {
    super.initState();
    _initAudio();
    _loadLessonDetail();
  }

  Future<void> _initAudio() async {
    await _tts.ensureInitialized();

    _tts.setCompletionHandler(() {
      if (mounted) setState(() => _playingKey = null);
    });
    _audioPlayer.onPlayerComplete.listen((_) {
      if (mounted) {
        setState(() {
          _playingKey = null;
          _audioPosition = Duration.zero;
        });
      }
    });
    _audioPlayer.onDurationChanged.listen((d) {
      if (mounted && _playingKey != null) {
        setState(() => _audioDuration = d);
      }
    });
    _audioPlayer.onPositionChanged.listen((p) {
      if (mounted && _playingKey != null) {
        setState(() => _audioPosition = p);
      }
    });
  }

  Future<void> _toggleSpeak(String key, String text) async {
    final clean = text.trim();
    if (clean.isEmpty) return;

    if (_playingKey == key) {
      await _tts.stop();
      await _audioPlayer.stop();
      if (mounted) setState(() => _playingKey = null);
      return;
    }

    await _tts.stop();
    await _tts.stop();
    await _audioPlayer.stop();
    if (mounted) setState(() => _playingKey = key);
    await _tts.speak(clean);
  }

  int? _findVocabIdForWord(String word) {
    final target = word.trim().toLowerCase();
    for (final v in _vocabList) {
      if (v is! Map) continue;
      final w = (v['word'] ?? '').toString().trim().toLowerCase();
      if (w == target) {
        return (v['id'] as num?)?.toInt();
      }
    }
    return null;
  }

  Future<void> _toggleRecordPronunciationWord(String key, String word) async {
    if (_recordingWordKey == key) {
      final path = await _audioRecorder.stop();
      if (!mounted) return;
      if (path != null && path.isNotEmpty && File(path).existsSync() && File(path).lengthSync() >= 500) {
        final vocabId = _findVocabIdForWord(word);
        setState(() {
          _recordingWordKey = null;
          _recordedWordPaths[key] = path;
          if (vocabId != null && vocabId > 0) _evaluatingWordKey = key;
        });
        if (vocabId != null && vocabId > 0) {
          final aiRes = await SpeechAiService.evaluatePronunciation(
            vocabId: vocabId,
            audioFilePath: path,
          );
          if (!mounted) return;
          setState(() {
            _evaluatingWordKey = null;
            if (aiRes['success'] == true && aiRes['data'] is Map<String, dynamic>) {
              final data = aiRes['data'] as Map<String, dynamic>;
              final score = (data['overall_score'] as num?)?.round();
              if (score != null) _recordedWordScores[key] = score;
              final fb = (data['feedback_vi'] ?? data['feedback'] ?? '').toString().trim();
              if (fb.isNotEmpty) _recordedWordFeedback[key] = fb;
            }
          });
        }
      } else {
        setState(() => _recordingWordKey = null);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Giữ hoặc nói rõ hơn một chút trước khi bấm dừng nhé!')),
        );
      }
      return;
    }

    if (_recordingWordKey != null) {
      await _audioRecorder.stop();
    }
    await _tts.stop();
    await _audioPlayer.stop();

    final hasPerm = await _audioRecorder.hasPermission();
    if (!hasPerm) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng cấp quyền Micro để luyện đọc.')),
      );
      return;
    }

    final dir = await getTemporaryDirectory();
    final filePath = '${dir.path}/pron_${widget.lessonId}_${DateTime.now().millisecondsSinceEpoch}.m4a';
    await _audioRecorder.start(
      const RecordConfig(
        encoder: AudioEncoder.aacLc,
        sampleRate: 44100,
        bitRate: 128000,
      ),
      path: filePath,
    );
    if (!mounted) return;
    setState(() {
      _playingKey = null;
      _recordingWordKey = key;
    });
  }

  Future<void> _togglePlaySelfRecord(String key) async {
    final playId = '${key}_self';
    if (_playingKey == playId) {
      await _audioPlayer.stop();
      if (mounted) setState(() => _playingKey = null);
      return;
    }
    final path = _recordedWordPaths[key];
    if (path == null || !File(path).existsSync()) return;
    await _tts.stop();
    await _audioPlayer.stop();
    if (mounted) setState(() => _playingKey = playId);
    await _audioPlayer.play(DeviceFileSource(path));
  }

  Map<String, dynamic> _parseContents(dynamic raw) {
    if (raw is Map<String, dynamic>) return raw;
    if (raw is Map) return Map<String, dynamic>.from(raw);
    if (raw is String && raw.trim().isNotEmpty) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) return decoded;
        if (decoded is Map) return Map<String, dynamic>.from(decoded);
      } catch (_) {}
    }
    return {};
  }

  Future<void> _loadLessonDetail({int retryCount = 0}) async {
    if (mounted) setState(() => _isLoading = true);
    final res = await LessonService.getLessonDetail(widget.lessonId);
    if (!mounted) return;

    if (res['success'] != true && retryCount < 1) {
      await Future.delayed(const Duration(milliseconds: 400));
      return _loadLessonDetail(retryCount: retryCount + 1);
    }

    Map<String, dynamic> detailMap = {};
    Map<String, dynamic> parsedContents = {};
    final List vocabs = [];
    final List grammars = [];
    final List answers = [];

    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
    detailMap = res['data'] as Map<String, dynamic>;
    parsedContents = _parseContents(detailMap['contents']);

    if (detailMap['vocab'] is List) {
    for (final v in detailMap['vocab'] as List) {
    if (v is Map<String, dynamic>) vocabs.add(v);
    }
    }
    if (detailMap['grammar'] is List) {
    for (final g in detailMap['grammar'] as List) {
    if (g is Map<String, dynamic>) grammars.add(g);
    }
    }
    if (detailMap['answerBook'] is List) {
    for (final a in detailMap['answerBook'] as List) {
    if (a is Map<String, dynamic>) answers.add(a);
    }
    }
    }

    setState(() {
    _lessonData = detailMap;
    _contents = parsedContents;
    _vocabList = vocabs;
    _grammarList = grammars;
    _answerBook = answers;
    _isLoading = false;
    });
  }

  List _extractActivityItems(Map act) {
    final rawItems = act['items'] is List ? act['items'] as List : const [];
    if (rawItems.isNotEmpty) return rawItems;
    final rawPrompts = act['prompts'] is List ? act['prompts'] as List : const [];
    if (rawPrompts.isNotEmpty) return rawPrompts;
    return const [];
  }

  TextEditingController _getController(String key) {
    return _textAnswers.putIfAbsent(key, () => TextEditingController());
  }

  Map<String, dynamic>? _findAnswerFor(int? activityNumber) {
    if (_answerBook.isEmpty || activityNumber == null) return null;

    for (final a in _answerBook) {
      if (a is! Map<String, dynamic>) continue;
      final code = (a['exerciseCode'] ?? '').toString().toUpperCase();
      final aNum = int.tryParse((a['questionNumber'] ?? '').toString());
      final codeMatches = code == 'EX_$activityNumber' ||
          code == 'EX$activityNumber' ||
          code.endsWith('_$activityNumber') ||
          code == '$activityNumber' ||
          aNum == activityNumber;

      if (codeMatches) {
        return a;
      }
    }
    return null;
  }

  String _cleanAnswerText(String raw) {
    return raw
        .replaceAll(RegExp(r'\|\s*---[\s|\-]*\|'), '')
        .replaceAll(RegExp(r'\n{3,}'), '\n\n')
        .trim();
  }

  bool _isTfType(String type) => const {
        'true_false',
        'true_false_listening',
        'true_false_correction',
        'reading_true_false',
      }.contains(type);

  bool _isTickType(String type) => const {
        'tick_questions',
        'tick_listening',
        'tick_table',
        'tick_table_listening',
        'tick_cross',
        'reading_tick_table',
      }.contains(type);

  bool _isCategorizeType(String type) => const {
        'categorize',
        'listen_and_categorize',
      }.contains(type);

  bool _isMatchingType(String type) => const {
        'matching',
        'reading_matching',
        'listen_and_match',
        'quiz_matching',
      }.contains(type);

  String _cleanQuestionAnswerTail(String val) {
    // Dạng "Do you remember all your new classmates' names? - Yes, I do." -> "Yes, I do."
    final qaMatch = RegExp(r'^[^?\n]+\?\s*[-–—]\s*(.+)$').firstMatch(val.trim());
    if (qaMatch != null) {
      return qaMatch.group(1)!.trim();
    }
    return val.trim();
  }

  List<MapEntry<String, String>> _extractItemOptions(dynamic item, String actType) {
    if (item is! Map) return const [];
    final rawOpts = item['options'];
    if (rawOpts is Map && rawOpts.isNotEmpty) {
      return rawOpts.entries
          .map((e) => MapEntry(e.key.toString(), e.value.toString()))
          .toList();
    }
    if (rawOpts is List && rawOpts.isNotEmpty) {
      return rawOpts
          .map((e) => MapEntry(e.toString(), e.toString()))
          .toList();
    }
    if (actType == 'choose_correct_option') {
      final txt = (item['text'] ?? item['question'] ?? '').toString();
      final m = RegExp(r'\(([^)]+/[^)]+)\)').firstMatch(txt);
      if (m != null) {
        return m
            .group(1)!
            .split('/')
            .map((s) => s.trim())
            .where((s) => s.isNotEmpty)
            .map((s) => MapEntry(s, s))
            .toList();
      }
    }
    if (actType == 'identify_countable_uncountable') {
      return const [
        MapEntry('C', 'Countable (Đếm được)'),
        MapEntry('U', 'Uncountable (Không đếm được)'),
      ];
    }
    return const [];
  }

  List<String> _resolveCategorizeWords(
    Map<String, dynamic> act,
    List parentActivities,
  ) {
    final direct = <String>[
      if (act['word_box'] is List) ...(act['word_box'] as List).map((e) => e.toString().trim()),
      if (act['words'] is List) ...(act['words'] as List).map((e) => e.toString().trim()),
    ].where((w) => w.isNotEmpty).toList();
    if (direct.isNotEmpty) return direct;

    // Ví dụ A Closer Look 1 Bài 2: "Put the words in 1 in the correct columns."
    final instr = (act['instruction'] ?? '').toString().toLowerCase();
    final refMatch = RegExp(r'(?:words\s+in|in)\s+(\d+)').firstMatch(instr);
    if (refMatch != null) {
      final refNum = int.tryParse(refMatch.group(1)!);
      if (refNum != null) {
        for (final other in parentActivities) {
          if (other is Map && int.tryParse((other['number'] ?? '').toString()) == refNum) {
            final refWords = <String>[
              if (other['words'] is List) ...(other['words'] as List).map((e) => e.toString().trim()),
              if (other['word_box'] is List) ...(other['word_box'] as List).map((e) => e.toString().trim()),
            ].where((w) => w.isNotEmpty).toList();
            if (refWords.isNotEmpty) return refWords;
          }
        }
      }
    }
    return const [];
  }

  Map<String, Set<String>> _extractCategorizeExpected(
    Map<String, dynamic>? ansRecord,
    List<String> columns,
    List<String> sourceWords,
  ) {
    final result = {for (final c in columns) c: <String>{}};
    if (ansRecord == null || columns.isEmpty) return result;
    final raw = (ansRecord['correctAnswer'] ?? '').toString();
    final tableLines = raw
        .split('\n')
        .map((l) => l.trim())
        .where((l) => l.startsWith('|'))
        .toList();
    if (tableLines.length < 2) return result;

    List<String> splitRow(String row) {
      final cols = row.split('|').map((c) => c.trim()).toList();
      if (cols.length >= 2 && cols.first.isEmpty && cols.last.isEmpty) {
        cols.removeAt(0);
        cols.removeLast();
      }
      return cols;
    }

    final headerCols = splitRow(tableLines.first);
    final colMapping = <int, String>{};
    for (int idx = 0; idx < headerCols.length; idx++) {
      final hLower = headerCols[idx].toLowerCase().replaceAll(RegExp(r'\([^)]*\)'), '').trim();
      for (final col in columns) {
        final cLower = col.toLowerCase().trim();
        if (hLower == cLower || hLower.startsWith(cLower)) {
          colMapping[idx] = col;
          break;
        }
      }
    }

    for (int r = 1; r < tableLines.length; r++) {
      if (tableLines[r].contains('---')) continue;
      final rowCols = splitRow(tableLines[r]);
      for (final entry in colMapping.entries) {
        if (entry.key >= rowCols.length) continue;
        final cellText = rowCols[entry.key].toLowerCase();
        for (final w in sourceWords) {
          if (cellText.contains(w.toLowerCase())) {
            result[entry.value]!.add(w);
          }
        }
      }
    }
    return result;
  }

  ({List<Map<String, String>> left, List<Map<String, String>> right})? _normalizeMatchingData(
    Map<String, dynamic> act,
  ) {
    List<Map<String, String>> toEntries(dynamic rawList, {String prefix = ''}) {
      if (rawList is! List) return const [];
      final out = <Map<String, String>>[];
      for (int i = 0; i < rawList.length; i++) {
        final e = rawList[i];
        if (e is Map) {
          final id = (e['id'] ?? '${i + 1}').toString().trim();
          final txt = (e['text'] ?? e['word'] ?? e['question'] ?? e['statement'] ?? '').toString().trim();
          out.add({'id': id, 'label': '$id. $txt', 'text': txt});
        } else {
          final s = e.toString().trim();
          final m = RegExp(r'^([A-Za-z0-9]+)\.\s*(.+)$').firstMatch(s);
          if (m != null) {
            out.add({'id': m.group(1)!, 'label': s, 'text': m.group(2)!.trim()});
          } else {
            final fallbackId = prefix.isNotEmpty ? '$prefix$s' : s;
            out.add({'id': fallbackId, 'label': prefix.isNotEmpty ? '$prefix$s' : s, 'text': s});
          }
        }
      }
      return out;
    }

    if (act['column_a'] is List && act['column_b'] is List) {
      return (left: toEntries(act['column_a']), right: toEntries(act['column_b']));
    }
    if (act['verbs'] is List && act['nouns'] is List) {
      return (left: toEntries(act['verbs']), right: toEntries(act['nouns']));
    }
    if (act['beginnings'] is List && act['endings'] is List) {
      return (left: toEntries(act['beginnings']), right: toEntries(act['endings']));
    }
    if (act['question_words'] is List && act['information'] is List) {
      return (left: toEntries(act['question_words']), right: toEntries(act['information']));
    }
    if (act['cities'] is List && act['adjectives'] is List) {
      return (left: toEntries(act['cities']), right: toEntries(act['adjectives']));
    }
    if (act['places'] is List && act['things'] is List) {
      return (left: toEntries(act['places']), right: toEntries(act['things']));
    }
    if (act['statements'] is List && act['options'] is List) {
      return (left: toEntries(act['statements']), right: toEntries(act['options']));
    }
    if (act['definitions'] is List && act['word_box'] is List) {
      return (left: toEntries(act['definitions']), right: toEntries(act['word_box']));
    }
    if (act['words'] is List && act['meanings'] is List) {
      return (left: toEntries(act['words']), right: toEntries(act['meanings']));
    }
    if (act['sentences'] is List && act['countries'] is List) {
      return (left: toEntries(act['sentences']), right: toEntries(act['countries']));
    }
    if (act['numbered_pictures'] is List && act['words'] is List) {
      return (left: toEntries(act['numbered_pictures'], prefix: 'Hình '), right: toEntries(act['words']));
    }
    if (act['numbered_pictures'] is List && act['ways'] is List) {
      return (left: toEntries(act['numbered_pictures'], prefix: 'Hình '), right: toEntries(act['ways']));
    }
    if (act['numbered_pictures'] is List && act['activities'] is List) {
      return (left: toEntries(act['numbered_pictures'], prefix: 'Hình '), right: toEntries(act['activities']));
    }
    if (act['diagrams'] is List && act['directions'] is List) {
      return (left: toEntries(act['diagrams'], prefix: 'Sơ đồ '), right: toEntries(act['directions']));
    }
    if (act['pictures'] is List && act['adjectives'] is List) {
      return (left: toEntries(act['pictures'], prefix: 'Tranh '), right: toEntries(act['adjectives']));
    }
    if (act['pictures'] is List && act['places'] is List) {
      return (left: toEntries(act['pictures'], prefix: 'Tranh '), right: toEntries(act['places']));
    }
    if (act['pictures'] is List && act['cities'] is List) {
      return (left: toEntries(act['pictures'], prefix: 'Tranh '), right: toEntries(act['cities']));
    }
    if (act['pictures'] is List && act['items'] is List) {
      return (left: toEntries(act['pictures'], prefix: 'Tranh '), right: toEntries(act['items']));
    }
    return null;
  }

  String _extractItemAnswer(
    Map<String, dynamic>? ansRecord,
    dynamic itemId,
    bool isTfExercise, {
    String actType = '',
    String itemText = '',
  }) {
    if (ansRecord == null) return '';
    final raw = (ansRecord['correctAnswer'] ?? '').toString().trim();
    if (raw.isEmpty) return '';

    final idStr = itemId.toString().trim().replaceAll(RegExp(r'^(Hình|Tranh|Sơ đồ)\s+'), '');
    final lines = raw.split('\n').map((l) => l.trim()).where((l) => l.isNotEmpty).toList();
    final isTick = _isTickType(actType);

    bool hasCheckMark(String s) {
      final v = s.trim().toLowerCase();
      return v.contains('✓') || v.contains('✔') || v == 'v';
    }

    bool hasCrossMark(String s) {
      final v = s.trim().toLowerCase();
      return v.contains('✗') || v.contains('✘') || v == 'x';
    }

    // 1. Dạng bảng True/False hoặc Tick/Cross (có cột T/F, hoặc bảng 2+ cột với dấu ✓ / ô trống)
    int tColIdx = -1;
    int fColIdx = -1;
    List<String> tableHeaderCols = const [];
    for (final line in lines) {
      if (!line.startsWith('|')) continue;
      final cols = line.split('|').map((c) => c.trim()).toList();
      if (cols.length >= 3 && cols.first.isEmpty && cols.last.isEmpty) {
        cols.removeAt(0);
        cols.removeLast();
      }
      if (cols.isEmpty || cols[0].startsWith('---')) continue;

      if (tColIdx == -1 && fColIdx == -1 && tableHeaderCols.isEmpty) {
        for (int i = 0; i < cols.length; i++) {
          final upper = cols[i].toUpperCase();
          if (upper == 'T' || upper.startsWith('T ') || upper.contains('(ĐÚNG)')) {
            tColIdx = i;
          } else if (upper == 'F' || upper.startsWith('F ') || upper.contains('(SAI)')) {
            fColIdx = i;
          }
        }
        // Lưu header nếu là bảng nhiều cột (ví dụ Let's Learn / Hello Fatty hoặc CHANNEL 1/2/3), không nuốt các dòng câu hỏi đánh số 1., 2., 3.
        final looksLikeNumberedRow = RegExp(r'^\d+\s*[.)]').hasMatch(cols[0]);
        if (!looksLikeNumberedRow && tColIdx == -1 && fColIdx == -1 && cols.length >= 2) {
          tableHeaderCols = cols;
          continue;
        }
        if (tColIdx != -1 || fColIdx != -1) continue;
      }

      final rowHead = cols[0];
      final headMatch = RegExp('^${RegExp.escape(idStr)}(?:[.)\\s]|\$)').hasMatch(rowHead);

      if ((tColIdx != -1 || fColIdx != -1) && headMatch) {
        if (tColIdx >= 0 && tColIdx < cols.length && (hasCheckMark(cols[tColIdx]) || hasCrossMark(cols[tColIdx]))) {
          return 'True';
        }
        if (fColIdx >= 0 && fColIdx < cols.length && (hasCheckMark(cols[fColIdx]) || hasCrossMark(cols[fColIdx]))) {
          return 'False';
        }
      }

      if (isTick && headMatch && cols.length >= 2) {
        if (actType == 'tick_cross') {
          if (cols.sublist(1).any(hasCheckMark)) return '✓';
          if (cols.sublist(1).any(hasCrossMark)) return '✗';
        } else if (tableHeaderCols.length == cols.length && cols.length >= 3) {
          final picked = <String>[];
          for (int cIdx = 1; cIdx < cols.length; cIdx++) {
            if (hasCheckMark(cols[cIdx])) picked.add(tableHeaderCols[cIdx]);
          }
          if (picked.isNotEmpty) return picked.join(', ');
        } else {
          if (cols.sublist(1).any((c) => hasCheckMark(c) || hasCrossMark(c))) {
            return '✓';
          }
          return 'UNCHECKED';
        }
      }
    }

    // 2. Dạng bảng tóm tắt các ô: | 1. A | 2. C | ... hoặc | 1. wear | 2. has | ... hoặc | 1 – e |
    final itemPattern = RegExp(
      '^${RegExp.escape(idStr)}\\s*(?:[.):\\-–—]|\\s+)\\s*(.+)\$',
      caseSensitive: false,
    );
    if (!isTick) {
      for (final line in lines) {
        if (!line.contains('|')) continue;
        final cells = line.split('|').map((c) => c.trim()).where((c) => c.isNotEmpty && !c.startsWith('---')).toList();
        if (cells.length == 2 &&
            itemPattern.hasMatch(cells[0]) &&
            !itemPattern.hasMatch(cells[1]) &&
            !RegExp(r'^\d+\s*[.):\-–—]').hasMatch(cells[1])) {
          // Dạng bảng 2 cột: | 1. Sunrise (...) | C. a boarding school (...) |
          return cells[1];
        }
        for (final cell in cells) {
          final m = itemPattern.firstMatch(cell);
          if (m != null) {
            final val = m.group(1)?.trim() ?? '';
            if (val.isNotEmpty) {
              if (isTfExercise) return _normalizeTfLabel(val);
              return _cleanQuestionAnswerTail(val);
            }
          }
        }
      }
    }

    // 3. Dạng liệt kê theo dòng: 1. ... hoặc 1) ... hoặc hội thoại nhiều dòng (1.\nA:\n...\nB:\n...)
    final nextItemStartPat = RegExp(r'^\d+\s*[.)](?:\s|$)');
    final speakerLabelPat = RegExp(r'^[A-Za-z][A-Za-z0-9\s]{0,12}:$');

    String collectMultiLineBlock(int startIdx, String initialPart) {
      final collected = <String>[];
      if (initialPart.isNotEmpty) collected.add(initialPart);

      for (int j = startIdx + 1; j < lines.length; j++) {
        final ln = lines[j];
        if (ln.startsWith('|') || nextItemStartPat.hasMatch(ln)) break;
        if (collected.isNotEmpty && speakerLabelPat.hasMatch(collected.last) && !speakerLabelPat.hasMatch(ln)) {
          collected[collected.length - 1] = '${collected.last} $ln';
        } else {
          collected.add(ln);
        }
      }
      return collected.join('\n').trim();
    }

    for (int i = 0; i < lines.length; i++) {
      final line = lines[i];
      if (line.startsWith('|')) continue;
      final m = itemPattern.firstMatch(line);
      if (m != null) {
        var val = m.group(1)?.trim() ?? '';
        final hasNextSpeaker = i + 1 < lines.length && speakerLabelPat.hasMatch(lines[i + 1].trim());
        if (val.isEmpty || speakerLabelPat.hasMatch(val) || hasNextSpeaker) {
          val = collectMultiLineBlock(i, val);
        }
        if (val.isNotEmpty) {
          if (isTick) {
            if (hasCheckMark(val)) return '✓';
            if (hasCrossMark(val)) return '✗';
          }
          if (isTfExercise) return _normalizeTfLabel(val);
          return _cleanQuestionAnswerTail(val);
        }
      }
      if ((line == '$idStr.' || line == '$idStr)') && i + 1 < lines.length) {
        final blockVal = collectMultiLineBlock(i, '');
        if (blockVal.isNotEmpty) {
          if (isTfExercise) return _normalizeTfLabel(blockVal);
          return _cleanQuestionAnswerTail(blockVal);
        }
      }
    }

    // 4. Dạng bảng 1 hàng liệt kê đáp án theo thứ tự không đánh số: | living room | bedroom | bathroom | kitchen |
    final numericIdx = int.tryParse(idStr);
    if (!isTick && numericIdx != null && numericIdx >= 1) {
      for (final line in lines) {
        if (!line.contains('|')) continue;
        final cells = line
            .split('|')
            .map((c) => c.trim())
            .where((c) => c.isNotEmpty && !c.startsWith('---'))
            .toList();
        if (cells.length >= 2 &&
            !cells.any((c) => RegExp(r'^\d+\s*[.)]').hasMatch(c)) &&
            numericIdx <= cells.length) {
          final val = cells[numericIdx - 1];
          return isTfExercise ? _normalizeTfLabel(val) : _cleanQuestionAnswerTail(val);
        }
      }
    }

    // 5. Dạng gán nhãn theo chữ cái (ví dụ câu hỏi "b. ____" khớp dòng "b. living room:")
    final letterPrefix = RegExp(r'^([a-z])\s*[.)]', caseSensitive: false).firstMatch(itemText.trim());
    if (letterPrefix != null) {
      final lKey = letterPrefix.group(1)!;
      final letterPat = RegExp('^${RegExp.escape(lKey)}\\s*[.):\\-–—]\\s*(.+)\$', caseSensitive: false);
      for (final line in lines) {
        if (line.startsWith('|')) continue;
        final m = letterPat.firstMatch(line);
        if (m != null) {
          final val = m.group(1)!.replaceAll(RegExp(r':+$'), '').trim();
          if (val.isNotEmpty) {
            return isTfExercise ? _normalizeTfLabel(val) : _cleanQuestionAnswerTail(val);
          }
        }
      }
    }

    // Nếu row chỉ chứa 1 câu trả lời duy nhất (không liệt kê nhiều số, nhiều chữ cái, hoặc nhiều ô '|')
    final hasMultiItems = RegExp(r'(?:^|\n|\|)\s*2[.)\s]').hasMatch(raw) ||
        RegExp(r'(?:^|\n)\s*[b-z][.):]', caseSensitive: false).hasMatch(raw) ||
        raw.split('|').where((c) => c.trim().isNotEmpty && !c.trim().startsWith('---')).length >= 2;
    if (!hasMultiItems) {
      return isTfExercise ? _normalizeTfLabel(raw) : _cleanAnswerText(raw);
    }

    return '';
  }

  String _normalizeCompare(String raw) {
    return raw
        .replaceAll(RegExp(r'\([^)]*\)'), ' ')
        .replaceAll(RegExp(r'''[.?!,;:'"’]+$'''), '')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim()
        .toLowerCase();
  }

  bool _isAnswerMatch({
    required String userAnswer,
    required String correctAnswer,
    required bool isTf,
    required bool hasOptions,
    bool isTick = false,
  }) {
    final c = correctAnswer.trim();
    if (c.isEmpty) return false;
    final u = userAnswer.trim();

    if (isTick) {
      if (c == 'UNCHECKED') return u.isEmpty;
      return u == c;
    }

    if (u.isEmpty) return false;

    if (isTf) {
      return _normalizeTfLabel(u).toLowerCase() == _normalizeTfLabel(c).toLowerCase();
    }
    if (hasOptions) {
      final uKey = u.toUpperCase();
      final cClean = _normalizeCompare(c).toUpperCase();
      if (uKey == cClean) return true;
      final letterMatch = RegExp(r'^([A-D])(?:\b|[.)])').firstMatch(c.toUpperCase());
      if (letterMatch != null && letterMatch.group(1) == uKey) return true;
      final uNormOpt = _normalizeCompare(u);
      final cNormOpt = _normalizeCompare(c);
      if ((uNormOpt == 'yes' || uNormOpt == 'no') && cNormOpt.startsWith(uNormOpt)) {
        return true;
      }
    }

    final uNorm = _normalizeCompare(u);
    final cNorm = _normalizeCompare(c);
    if (uNorm == cNorm) return true;

    // So khớp cho dạng nối "A. ...": nếu u bắt đầu bằng "C." hoặc "a boarding school" khớp c
    final cPrefix = RegExp(r'^([a-z0-9]+)\.\s*(.+)$').firstMatch(cNorm);
    final uPrefix = RegExp(r'^([a-z0-9]+)\.\s*(.+)$').firstMatch(uNorm);
    if (cPrefix != null && (uNorm == cPrefix.group(1) || uNorm == cPrefix.group(2) || (uPrefix != null && uPrefix.group(1) == cPrefix.group(1)))) {
      return true;
    }

    final parts = cNorm.split(RegExp(r'\s*(?:/|\bor\b)\s*'));
    if (parts.any((p) => p.isNotEmpty && p == uNorm)) return true;

    // Hỗ trợ câu tách 2 chỗ trống dạng "_______ you (2. have) _______" -> "Do you have" hoặc "Do have"
    final uWords = uNorm.replaceAll(RegExp(r'[,/\-]+'), ' ').trim().split(RegExp(r'\s+'));
    final cWords = cNorm.split(RegExp(r'\s+'));
    if (cWords.length >= 3 &&
        uWords.length == 2 &&
        uWords.first == cWords.first &&
        uWords.last == cWords.last) {
      return true;
    }

    return false;
  }

  List<String> _extractLineBlankIds(String lineText, String actType) {
    final matches = RegExp(r'\((\d+)(?:\.[^)]*)?\)').allMatches(lineText).toList();
    if (matches.isNotEmpty) {
      return matches.map((m) => m.group(1)!).toList();
    }
    if (actType != 'dialogue' && lineText.contains('___')) {
      final numPrefix = RegExp(r'^(\d+)\s*[.)]').firstMatch(lineText.trim());
      if (numPrefix != null) return [numPrefix.group(1)!];
    }
    return const [];
  }

  List<String> _extractTextBlankIds(String text) {
    final ids = <String>[];
    final seen = <String>{};
    for (final m in RegExp(r'\((\d+)(?:\.[^)]*)?\)|(?:^|\s)(\d+)\.\s*_{2,}').allMatches(text)) {
      final id = m.group(1) ?? m.group(2);
      if (id != null && seen.add(id)) {
        ids.add(id);
      }
    }
    return ids;
  }

  String _extractPassageText(Map<String, dynamic> act) {
    final direct = (act['passage'] ?? act['letter'] ?? act['text'] ?? '').toString().trim();
    if (direct.isNotEmpty) return direct;
    if (act['email'] is Map) {
      return (act['email']['body'] ?? '').toString().trim();
    }
    return '';
  }

  List<String> _collectActivityBlankIds(Map<String, dynamic> act) {
    final type = (act['type'] ?? '').toString();
    final ids = <String>[];
    final seen = <String>{};

    final lines = act['lines'] is List ? act['lines'] as List : [];
    for (final l in lines) {
      if (l is! Map) continue;
      final text = (l['text'] ?? '').toString();
      for (final id in _extractLineBlankIds(text, type)) {
        if (seen.add(id)) ids.add(id);
      }
    }

    if (ids.isEmpty) {
      final pText = _extractPassageText(act);
      if (pText.isNotEmpty) {
        for (final id in _extractTextBlankIds(pText)) {
          if (seen.add(id)) ids.add(id);
        }
      }
    }
    return ids;
  }

  ({int correct, int total}) _computeScoreSummary() {
    int correct = 0;
    int total = 0;

    void checkActivities(List acts, String prefix) {
      for (int idx = 0; idx < acts.length; idx++) {
        final act = acts[idx];
        if (act is! Map) continue;
        final actMap = Map<String, dynamic>.from(act);
        final number = int.tryParse((act['number'] ?? '').toString());
        final type = (act['type'] ?? '').toString();
        final ansRecord = _findAnswerFor(number);

        // 1. Dạng kéo thả phân loại cột (categorize / listen_and_categorize)
        if (_isCategorizeType(type) && act['columns'] is List) {
          final columns = (act['columns'] as List).map((e) => e.toString()).toList();
          final sourceWords = _resolveCategorizeWords(actMap, acts);
          if (columns.isNotEmpty && sourceWords.isNotEmpty) {
            final expectedByCol = _extractCategorizeExpected(ansRecord, columns, sourceWords);
            for (final word in sourceWords) {
              String? expectedCol;
              for (final e in expectedByCol.entries) {
                if (e.value.contains(word)) {
                  expectedCol = e.key;
                  break;
                }
              }
              if (expectedCol == null) continue;
              total++;
              final chosen = _dragAssignments['${prefix}_${idx}_cat_$word'];
              if (chosen == expectedCol) correct++;
            }
            continue;
          }
        }

        // 2. Dạng nối cặp (matching / listen_and_match / quiz_matching)
        if (_isMatchingType(type)) {
          final matchData = _normalizeMatchingData(actMap);
          if (matchData != null && matchData.left.isNotEmpty) {
            for (final leftEntry in matchData.left) {
              final lId = leftEntry['id'] ?? '';
              final correctAns = _extractItemAnswer(ansRecord, lId, false, actType: type);
              if (correctAns.isEmpty) continue;
              total++;
              final userVal = _dragAssignments['${prefix}_${idx}_match_$lId'] ?? '';
              if (_isAnswerMatch(
                userAnswer: userVal,
                correctAnswer: correctAns,
                isTf: false,
                hasOptions: false,
              )) {
                correct++;
              }
            }
            continue;
          }
        }

        // 3. Dạng bảng tick nhiều cột (reading_tick_table / tick_table_listening)
        if (type == 'reading_tick_table' || type == 'tick_table_listening') {
          final rows = type == 'reading_tick_table'
              ? (act['statements'] is List ? act['statements'] as List : [])
              : (act['programmes'] is List ? act['programmes'] as List : []);
          final cols = type == 'reading_tick_table'
              ? ((act['programmes'] is List ? act['programmes'] as List : [])
                  .map((p) => p is Map ? (p['name'] ?? '').toString() : p.toString())
                  .where((s) => s.isNotEmpty)
                  .toList())
              : ((act['channels'] is List ? act['channels'] as List : []).map((c) => c.toString()).toList());
          if (rows.isNotEmpty && cols.isNotEmpty) {
            for (int rIdx = 0; rIdx < rows.length; rIdx++) {
              final r = rows[rIdx];
              final rId = r is Map ? (r['id'] ?? (rIdx + 1)) : (rIdx + 1);
              final correctAns = _extractItemAnswer(ansRecord, rId, false, actType: type);
              if (correctAns.isEmpty) continue;
              total++;
              final selected = _multiChoiceAnswers['${prefix}_${idx}_tbl_$rId'] ?? {};
              final expectedCols = correctAns.split(',').map((e) => e.trim().toLowerCase()).where((e) => e.isNotEmpty).toSet();
              final userCols = selected.map((e) => e.trim().toLowerCase()).toSet();
              if (expectedCols.isNotEmpty && expectedCols.length == userCols.length && expectedCols.containsAll(userCols)) {
                correct++;
              }
            }
            continue;
          }
        }

        // 4. Dạng danh sách câu hỏi (items hoặc prompts/cues)
        final items = _extractActivityItems(act);
        if (items.isNotEmpty && type != 'circle_items' && type != 'ordering') {
          final isTf = _isTfType(type);
          final isTick = _isTickType(type);
          for (int iIdx = 0; iIdx < items.length; iIdx++) {
            final item = items[iIdx];
            dynamic itemId = iIdx + 1;
            if (item is Map) {
              itemId = item['id'] ?? (iIdx + 1);
            } else {
              final m = RegExp(r'^(\d+)\s*[.)]').firstMatch(item.toString().trim());
              if (m != null) itemId = m.group(1)!;
            }
            final itemKey = '${prefix}_${idx}_item_$itemId';
            final optionsList = _extractItemOptions(item, type);
            final hasOptions = optionsList.isNotEmpty;
            final correctAns = _extractItemAnswer(ansRecord, itemId, isTf, actType: type);
            if (correctAns.isEmpty) continue;

            total++;
            final userVal = (isTf || isTick || hasOptions)
                ? (_choiceAnswers[itemKey] ?? '')
                : _getController(itemKey).text;
            if (_isAnswerMatch(
              userAnswer: userVal,
              correctAnswer: correctAns,
              isTf: isTf,
              hasOptions: hasOptions,
              isTick: isTick,
            )) {
              correct++;
            }
          }
        } else {
          final blankIds = _collectActivityBlankIds(actMap);
          if (blankIds.isNotEmpty) {
            for (final blankId in blankIds) {
              final correctAns = _extractItemAnswer(ansRecord, blankId, false);
              if (correctAns.isEmpty) continue;
              total++;
              final itemKey = '${prefix}_${idx}_item_$blankId';
              if (_isAnswerMatch(
                userAnswer: _getController(itemKey).text,
                correctAnswer: correctAns,
                isTf: false,
                hasOptions: false,
              )) {
                correct++;
              }
            }
          } else if ((type == 'picture_prepositions' || type == 'picture_fill_in_the_blank') &&
              act['numbered_pictures'] is List) {
            for (final pic in act['numbered_pictures'] as List) {
              final pId = pic is Map ? (pic['id'] ?? pic['number']) : pic;
              if (pId == null) continue;
              final correctAns = _extractItemAnswer(ansRecord, pId, false, actType: type);
              if (correctAns.isEmpty) continue;
              total++;
              final itemKey = '${prefix}_${idx}_item_$pId';
              if (_isAnswerMatch(
                userAnswer: _getController(itemKey).text,
                correctAnswer: correctAns,
                isTf: false,
                hasOptions: false,
              )) {
                correct++;
              }
            }
          }
        }
      }
    }

    final rootActivities = _contents['activities'] is List ? _contents['activities'] as List : [];
    checkActivities(rootActivities, 'root');
    final sections = _contents['sections'] is List ? _contents['sections'] as List : [];
    for (int sIdx = 0; sIdx < sections.length; sIdx++) {
      final sec = sections[sIdx];
      if (sec is Map && sec['activities'] is List) {
        checkActivities(sec['activities'] as List, 'sec_${sIdx}_act');
      }
    }
    return (correct: correct, total: total);
  }

  String _normalizeTfLabel(String raw) {
    final u = raw.trim().toUpperCase();
    if (u == 'T' || u == 'TRUE' || u.startsWith('T ') || u.startsWith('T(')) return 'True';
    if (u == 'F' || u == 'FALSE' || u.startsWith('F ') || u.startsWith('F(')) return 'False';
    return raw;
  }

  String _extractItemTranslation(Map<String, dynamic>? ansRecord, dynamic itemId) {
    if (ansRecord == null) return '';
    final raw = (ansRecord['correctAnswer'] ?? '').toString().trim();
    if (raw.isEmpty) return '';

    final idStr = itemId.toString().trim().replaceAll(RegExp(r'^(Hình|Tranh|Sơ đồ)\s+'), '');
    final lines = raw.split('\n').map((l) => l.trim()).where((l) => l.isNotEmpty).toList();
    final rowPattern = RegExp('^${RegExp.escape(idStr)}\\s*(?:[.)\\-–—]|\\s+)');

    String extractTrailingParen(String text) {
      final m = RegExp(r'\(([^()]{4,})\)\s*\.?$').firstMatch(text.trim());
      if (m == null) return '';
      final inside = m.group(1)!.trim();
      final lower = inside.toLowerCase();
      if (lower == 'đúng' || lower == 'sai' || lower == 'true' || lower == 'false') return '';
      return inside;
    }

    for (final line in lines) {
      if (!line.startsWith('|')) continue;
      final cols = line
          .split('|')
          .map((c) => c.trim())
          .where((c) => c.isNotEmpty && !c.startsWith('---'))
          .toList();
      if (cols.isEmpty) continue;
      for (final c in cols) {
        if (rowPattern.hasMatch(c)) {
          final tr = extractTrailingParen(c);
          if (tr.isNotEmpty) return tr;
        }
      }
    }

    for (int i = 0; i < lines.length; i++) {
      final line = lines[i];
      if (line.startsWith('|')) continue;
      if (rowPattern.hasMatch(line)) {
        final sameLineTr = extractTrailingParen(line);
        if (sameLineTr.isNotEmpty) return sameLineTr;
        for (int j = i + 1; j < lines.length && j <= i + 3; j++) {
          final nextLine = lines[j];
          if (RegExp(r'^\d+\s*[.)]').hasMatch(nextLine)) break;
          if (nextLine.startsWith('(') && nextLine.endsWith(')')) {
            final inside = nextLine.substring(1, nextLine.length - 1).trim();
            if (inside.length >= 4) return inside;
          }
        }
      }
    }
    return '';
  }

  @override
  void dispose() {
    _tts.stop();
    _audioPlayer.dispose();
    _audioRecorder.dispose();
    for (final c in _textAnswers.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    return Scaffold(
      backgroundColor: colors.background,
      appBar: AppBar(
        backgroundColor: colors.card,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: colors.textPrimary, size: 20),
          onPressed: () {
            if (Navigator.of(context).canPop()) Navigator.of(context).pop();
          },
        ),
        title: Text(
          widget.unitTitle,
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: colors.textPrimary),
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _buildJsonLessonView(),
                  if (_hasCompletedPractice) ...[
                    Builder(
                      builder: (_) {
                        final scoreInfo = _computeScoreSummary();
                        if (scoreInfo.total == 0) return const SizedBox.shrink();
                        final allCorrect = scoreInfo.correct == scoreInfo.total;
                        return Container(
                          margin: const EdgeInsets.only(top: 12),
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: allCorrect ? const Color(0xFFECFDF5) : const Color(0xFFEFF6FF),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(
                              color: allCorrect ? const Color(0xFF6EE7B7) : const Color(0xFFBFDBFE),
                            ),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                allCorrect ? Icons.emoji_events_rounded : Icons.fact_check_rounded,
                                color: allCorrect ? const Color(0xFF059669) : _primaryBlue,
                                size: 22,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  'Kết quả kiểm tra: ${scoreInfo.correct} / ${scoreInfo.total} câu đúng',
                                  style: TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w900,
                                    color: allCorrect ? const Color(0xFF047857) : _textPrimary,
                                  ),
                                ),
                              ),
                              TextButton(
                                onPressed: () {
                                  setState(() {
                                    _hasCompletedPractice = false;
                                    _choiceAnswers.clear();
                                    for (final c in _textAnswers.values) {
                                      c.clear();
                                    }
                                  });
                                },
                                child: const Text('Làm lại', style: TextStyle(fontWeight: FontWeight.w800)),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 14),
                    ElevatedButton.icon(
                      onPressed: _isCompleting
                          ? null
                          : () async {
                              setState(() => _isCompleting = true);
                              await _tts.stop();
                              await _audioPlayer.stop();
                              await LessonService.updateProgress(widget.lessonId, 100);
                              if (context.mounted && Navigator.of(context).canPop()) {
                                Navigator.of(context).pop();
                              }
                            },
                      icon: _isCompleting
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                            )
                          : const Icon(Icons.check_circle_rounded),
                      label: Text(
                        _isCompleting ? 'Đang lưu tiến độ...' : 'Hoàn thành bài học này',
                        style: const TextStyle(fontWeight: FontWeight.w900),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF059669),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                    ),
                  ],
                ],
              ),
            ),
    );
  }

  Widget _buildJsonLessonView() {
    final subtitle = _contents['subtitle']?.toString().trim() ?? '';
    final pages = _contents['pages'] is List ? (_contents['pages'] as List).join(', ') : '';
    final unitsCovered = _contents['units_covered'] is List
        ? (_contents['units_covered'] as List).join(', ')
        : '';
    final reviewNum = _contents['review_number'];
    final headerTitle = subtitle.isNotEmpty
        ? subtitle
        : (unitsCovered.isNotEmpty
            ? 'Review ${reviewNum ?? ''} • Ôn tập Units $unitsCovered'.trim()
            : (_lessonData['title']?.toString() ?? ''));
    final rootActivities = _contents['activities'] is List ? _contents['activities'] as List : [];
    final sections = _contents['sections'] is List ? _contents['sections'] as List : [];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // 1. Nút tách riêng sang màn hình Từ vựng Flashcard nếu lesson này có dữ liệu trong bảng vocab
        if (_vocabList.isNotEmpty) ...[
          InkWell(
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => VocabularyFlashcardScreen(
                    lessonId: widget.lessonId,
                    unitTitle: widget.unitTitle,
                  ),
                ),
              );
            },
            borderRadius: BorderRadius.circular(18),
            child: Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF1D54E8), Color(0xFF0EA5E9)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(18),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(Icons.style_rounded, color: Colors.white, size: 24),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Học Từ Vựng (${_vocabList.length} từ)',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Colors.white),
                        ),
                        const SizedBox(height: 2),
                        const Text(
                          'Mở thẻ Flashcard, nghe phát âm & luyện đọc',
                          style: TextStyle(fontSize: 12, color: Colors.white),
                        ),
                      ],
                    ),
                  ),
                  const Icon(Icons.arrow_forward_ios_rounded, color: Colors.white, size: 18),
                ],
              ),
            ),
          ),
        ],

        // 2. Nút tách riêng sang màn hình Ngữ pháp nếu lesson này có dữ liệu trong bảng grammar
        if (_grammarList.isNotEmpty) ...[
          InkWell(
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => GrammarLessonScreen(
                    lessonId: widget.lessonId,
                    unitTitle: widget.unitTitle,
                  ),
                ),
              );
            },
            borderRadius: BorderRadius.circular(18),
            child: Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF7C3AED), Color(0xFF4F46E5)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(18),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(Icons.menu_book_rounded, color: Colors.white, size: 24),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Học Ngữ Pháp (${_grammarList.length} chuyên đề)',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Colors.white),
                        ),
                        const SizedBox(height: 2),
                        const Text(
                          'Xem công thức, dấu hiệu & làm bài tập ngữ pháp',
                          style: TextStyle(fontSize: 12, color: Colors.white),
                        ),
                      ],
                    ),
                  ),
                  const Icon(Icons.arrow_forward_ios_rounded, color: Colors.white, size: 18),
                ],
              ),
            ),
          ),
        ],

        // 3. Nội dung bài học & bài tập SGK từ cột contents (JSONB)
        if (headerTitle.isNotEmpty || pages.isNotEmpty) ...[
          Builder(
            builder: (ctx) {
              final colors = AppThemeColors.of(ctx);
              return Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: BoxDecoration(
                  color: colors.isDark ? const Color(0xFF1E3A8A).withValues(alpha: 0.35) : const Color(0xFFEFF6FF),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: colors.isDark ? const Color(0xFF3B82F6).withValues(alpha: 0.4) : const Color(0xFFBFDBFE),
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.auto_stories_rounded,
                      color: colors.isDark ? const Color(0xFF60A5FA) : _primaryBlue,
                      size: 22,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        headerTitle,
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w900,
                          color: colors.isDark ? const Color(0xFF93C5FD) : _primaryBlue,
                        ),
                      ),
                    ),
                    if (pages.isNotEmpty)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                        decoration: BoxDecoration(
                          color: colors.card,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          'Trang $pages',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w800,
                            color: colors.isDark ? const Color(0xFF93C5FD) : _primaryBlue,
                          ),
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
        ],

        for (int idx = 0; idx < rootActivities.length; idx++) ...[
          if (rootActivities[idx] is Map)
            _buildActivityCard(
              Map<String, dynamic>.from(rootActivities[idx] as Map),
              'root_$idx',
              parentActivities: rootActivities,
            ),
        ],

        for (int sIdx = 0; sIdx < sections.length; sIdx++) ...[
          if (sections[sIdx] is Map)
            _buildSectionBlock(Map<String, dynamic>.from(sections[sIdx] as Map), sIdx),
        ],

        const SizedBox(height: 8),

        if (!_hasCompletedPractice)
          ElevatedButton.icon(
            onPressed: () {
              setState(() => _hasCompletedPractice = true);
              LessonService.updateProgress(widget.lessonId, 85);
            },
            icon: const Icon(Icons.fact_check_rounded),
            label: Text(
              _answerBook.isNotEmpty ? 'Kiểm tra bài & Xem toàn bộ đáp án' : 'Đã học xong nội dung bài',
              style: const TextStyle(fontWeight: FontWeight.w900),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: _primaryBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
          ),
      ],
    );
  }

  Widget _buildEmailCardWidget(Map email, String eKey) {
    final body = email['body']?.toString() ?? '';
    final toStr = (email['to'] ?? '').toString().trim();
    final subjectStr = (email['subject'] ?? '').toString().trim();
    final dateStr = (email['date'] ?? '').toString().trim();

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFBFDBFE)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (toStr.isNotEmpty)
                      Text(
                        'To: $toStr',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _textSecondary),
                      ),
                    if (dateStr.isNotEmpty)
                      Text(
                        'Date: $dateStr',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _textSecondary),
                      ),
                    if (subjectStr.isNotEmpty)
                      Text(
                        'Subject: $subjectStr',
                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: _textPrimary),
                      ),
                  ],
                ),
              ),
              if (body.trim().isNotEmpty)
                GestureDetector(
                  onTap: () => _toggleSpeak(eKey, body),
                  child: Icon(
                    _playingKey == eKey ? Icons.stop_circle_rounded : Icons.volume_up_rounded,
                    color: _primaryBlue,
                    size: 22,
                  ),
                ),
            ],
          ),
          const Divider(height: 16),
          Text(
            body,
            style: const TextStyle(fontSize: 13.5, color: _textPrimary, height: 1.55),
          ),
        ],
      ),
    );
  }

  Widget _buildAdvertisementCardWidget(Map ad) {
    final title = (ad['title'] ?? '').toString().trim();
    final tagline = (ad['tagline'] ?? '').toString().trim();
    final where = (ad['where'] ?? '').toString().trim();
    final contact = (ad['contact'] ?? '').toString().trim();
    final acts = ad['activities'] is List ? ad['activities'] as List : const [];

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFF0F9FF),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFBAE6FD)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (title.isNotEmpty)
            Text(
              title,
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: _primaryBlue),
            ),
          if (tagline.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(tagline, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: _textPrimary)),
          ],
          if (where.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text('Địa điểm & Thời gian: $where', style: const TextStyle(fontSize: 12, color: _textSecondary)),
          ],
          if (acts.isNotEmpty) ...[
            const SizedBox(height: 8),
            for (final a in acts)
              Padding(
                padding: const EdgeInsets.only(bottom: 2),
                child: Text('• $a', style: const TextStyle(fontSize: 12.5, color: _textPrimary)),
              ),
          ],
          if (contact.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(contact, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: _primaryBlue)),
          ],
        ],
      ),
    );
  }

  Widget _buildSectionBlock(Map<String, dynamic> section, int sIdx) {
    final name = section['name']?.toString().trim() ?? '';
    final topic = (section['topic'] ?? section['title'] ?? section['focus'] ?? '').toString().trim();
    final sectionInstr = section['instruction']?.toString().trim() ?? '';
    final topics = section['topics'] is List ? section['topics'] as List : [];
    final passages = section['passages'] is List
        ? section['passages'] as List
        : (section['passage'] != null ? [section['passage']] : []);
    final email = section['email'] is Map ? Map<String, dynamic>.from(section['email'] as Map) : null;
    final activities = section['activities'] is List ? section['activities'] as List : [];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (name.isNotEmpty || topic.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.only(bottom: 10, top: 4),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: _primaryBlue,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    name.isNotEmpty ? name : 'Phần ${sIdx + 1}',
                    style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w900, color: Colors.white),
                  ),
                ),
                if (topic.isNotEmpty) ...[
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      topic,
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: _textPrimary),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],

        if (sectionInstr.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Text(
              sectionInstr,
              style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: _textSecondary),
            ),
          ),
        ],

        if (_extractAudioSource(section).isNotEmpty) ...[
          _buildAudioPlayerWidget(
            _extractAudioSource(section),
            'sec_${sIdx}_mp3',
            title: name.isNotEmpty ? 'File nghe $name (.mp3)' : null,
          ),
          const SizedBox(height: 10),
        ],

        for (final img in _extractImagesFromMap(section)) ...[
          _buildExerciseImageWidget(img['src']!, caption: img['caption']),
          const SizedBox(height: 10),
        ],

        for (int tIdx = 0; tIdx < topics.length; tIdx++) ...[
          Builder(
            builder: (_) {
              final rawTopic = topics[tIdx];
              if (rawTopic is! Map) return const SizedBox.shrink();
              final area = rawTopic['area']?.toString().trim() ?? 'Chủ điểm ${tIdx + 1}';
              final summary = rawTopic['summary']?.toString().trim() ?? '';
              final tKey = 'sec_${sIdx}_topic_$tIdx';

              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(15),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: const Color(0xFFEFF6FF),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            area,
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w900,
                              color: _primaryBlue,
                            ),
                          ),
                        ),
                        if (summary.isNotEmpty)
                          GestureDetector(
                            onTap: () => _toggleSpeak(tKey, summary),
                            child: Icon(
                              _playingKey == tKey ? Icons.stop_circle_rounded : Icons.volume_up_rounded,
                              color: _primaryBlue,
                              size: 20,
                            ),
                          ),
                      ],
                    ),
                    if (summary.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Text(
                        summary,
                        style: const TextStyle(
                          fontSize: 13.5,
                          color: _textPrimary,
                          height: 1.48,
                        ),
                      ),
                    ],
                  ],
                ),
              );
            },
          ),
        ],

        for (int pIdx = 0; pIdx < passages.length; pIdx++) ...[
          Builder(
            builder: (_) {
              final p = passages[pIdx];
              final pTitle = p is Map ? (p['title'] ?? '').toString().trim() : '';
              final text = p is Map ? (p['text'] ?? p['content'] ?? '').toString() : p.toString();
              final pKey = 'sec_${sIdx}_pas_$pIdx';
              return Container(
                margin: const EdgeInsets.only(bottom: 14),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: const Color(0xFFBFDBFE)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            pTitle.isNotEmpty ? 'Bài đọc: $pTitle' : 'Bài đọc (Reading Passage)',
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900, color: _primaryBlue),
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton.icon(
                          onPressed: () => _toggleSpeak(pKey, text),
                          icon: Icon(_playingKey == pKey ? Icons.stop_rounded : Icons.volume_up_rounded, size: 17),
                          label: Text(
                            _playingKey == pKey ? 'Dừng đọc' : 'Nghe bài đọc',
                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                          ),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _playingKey == pKey ? const Color(0xFFDC2626) : _primaryBlue,
                            foregroundColor: Colors.white,
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            elevation: 0,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      text,
                      style: const TextStyle(fontSize: 13.5, color: _textPrimary, height: 1.55),
                    ),
                  ],
                ),
              );
            },
          ),
        ],

        if (section['advertisement'] is Map) ...[
          _buildAdvertisementCardWidget(section['advertisement'] as Map),
        ],

        if (email != null) ...[
          _buildEmailCardWidget(email, 'sec_${sIdx}_email'),
        ],

        for (int aIdx = 0; aIdx < activities.length; aIdx++) ...[
          if (activities[aIdx] is Map)
            _buildActivityCard(
              Map<String, dynamic>.from(activities[aIdx] as Map),
              'sec_${sIdx}_act_$aIdx',
              parentActivities: activities,
            ),
        ],
      ],
    );
  }

  bool _looksLikeImagePath(String s) {
    final t = s.trim().toLowerCase();
    if (t.isEmpty) return false;
    return t.startsWith('http://') ||
        t.startsWith('https://') ||
        t.startsWith('/uploads/') ||
        t.startsWith('uploads/') ||
        t.startsWith('assets/') ||
        RegExp(r'\.(png|jpe?g|webp|gif)(\?.*)?$').hasMatch(t);
  }

  String _resolveMediaUrl(String src, {required String defaultSubdir, bool isAudio = false}) {
    final trimmed = src.trim();
    final driveMatch = RegExp(r'drive\.google\.com/file/d/([a-zA-Z0-9_-]+)').firstMatch(trimmed);
    if (driveMatch != null) {
      final exportMode = isAudio ? 'download' : 'view';
      return 'https://drive.google.com/uc?export=$exportMode&id=${driveMatch.group(1)}';
    }
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('assets/')) {
      return trimmed;
    }
    if (trimmed.startsWith('/')) {
      return '${ApiClient.serverOrigin}$trimmed';
    }
    if (trimmed.startsWith('uploads/')) {
      return '${ApiClient.serverOrigin}/$trimmed';
    }
    return '${ApiClient.serverOrigin}/uploads/$defaultSubdir/$trimmed';
  }

  String _resolveImageUrl(String src) => _resolveMediaUrl(src, defaultSubdir: 'exercises');

  String _resolveAudioUrl(String src) => _resolveMediaUrl(src, defaultSubdir: 'audio', isAudio: true);

  String _extractAudioSource(Map raw) {
    for (final k in ['audio_url', 'audioUrl', 'audio', 'mp3', 'audio_file']) {
      final v = (raw[k] ?? '').toString().trim();
      if (v.isNotEmpty) return v;
    }
    final track = (raw['audio_track'] ?? '').toString().trim();
    if (track.isNotEmpty &&
        (track.startsWith('http://') ||
            track.startsWith('https://') ||
            track.startsWith('/') ||
            track.startsWith('assets/') ||
            track.startsWith('uploads/') ||
            RegExp(r'\.(mp3|wav|m4a|ogg|aac)(\?.*)?$', caseSensitive: false).hasMatch(track))) {
      return track;
    }
    return '';
  }

  String _formatAudioDuration(Duration d) {
    final mins = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final secs = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  Future<void> _togglePlayAudio(String audioKey, String src) async {
    if (_playingKey == audioKey) {
      await _audioPlayer.stop();
      if (mounted) {
        setState(() {
          _playingKey = null;
          _audioPosition = Duration.zero;
        });
      }
      return;
    }

    await _tts.stop();
    await _audioPlayer.stop();

    final resolved = _resolveAudioUrl(src);
    if (mounted) {
      setState(() {
        _playingKey = audioKey;
        _audioPosition = Duration.zero;
        _audioDuration = Duration.zero;
      });
    }

    try {
      if (resolved.startsWith('assets/')) {
        await _audioPlayer.play(AssetSource(resolved.substring('assets/'.length)));
      } else {
        await _audioPlayer.play(UrlSource(resolved));
      }
    } catch (_) {
      if (mounted) {
        setState(() => _playingKey = null);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không phát được file âm thanh: $src')),
        );
      }
    }
  }

  Widget _buildAudioPlayerWidget(String src, String audioKey, {String? title}) {
    final colors = AppThemeColors.of(context);
    final isPlaying = _playingKey == audioKey;
    final totalMs = _audioDuration.inMilliseconds;
    final posMs = _audioPosition.inMilliseconds.clamp(0, totalMs > 0 ? totalMs : 0);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: isPlaying
            ? (colors.isDark ? const Color(0xFF1E3A8A).withValues(alpha: 0.35) : const Color(0xFFEFF6FF))
            : colors.subCard,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: isPlaying
              ? _primaryBlue
              : (colors.isDark ? colors.border : const Color(0xFFBFDBFE)),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              GestureDetector(
                onTap: () => _togglePlayAudio(audioKey, src),
                child: Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: isPlaying ? const Color(0xFFDC2626) : _primaryBlue,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    isPlaying ? Icons.stop_rounded : Icons.play_arrow_rounded,
                    color: Colors.white,
                    size: 22,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title?.isNotEmpty == true ? title! : 'File nghe bài học (.mp3)',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: colors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      isPlaying
                          ? (_audioDuration > Duration.zero
                              ? '${_formatAudioDuration(_audioPosition)} / ${_formatAudioDuration(_audioDuration)}'
                              : 'Đang phát...')
                          : 'Bấm để nghe file audio',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: isPlaying ? _primaryBlue : _textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (isPlaying && totalMs > 0) ...[
            const SizedBox(height: 4),
            SliderTheme(
              data: SliderTheme.of(context).copyWith(
                trackHeight: 3,
                thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 6),
                overlayShape: const RoundSliderOverlayShape(overlayRadius: 12),
              ),
              child: Slider(
                value: posMs.toDouble(),
                max: totalMs.toDouble(),
                activeColor: _primaryBlue,
                inactiveColor: const Color(0xFFCBD5E1),
                onChanged: (v) async {
                  await _audioPlayer.seek(Duration(milliseconds: v.round()));
                },
              ),
            ),
          ],
        ],
      ),
    );
  }

  List<Map<String, String>> _extractImagesFromMap(Map raw) {
    final out = <Map<String, String>>[];
    void addOne(dynamic entry) {
      if (entry is String && _looksLikeImagePath(entry)) {
        out.add({'src': entry.trim(), 'caption': ''});
      } else if (entry is Map) {
        final s = (entry['image'] ?? entry['image_url'] ?? entry['url'] ?? entry['src'] ?? '').toString().trim();
        if (_looksLikeImagePath(s)) {
          final cap = (entry['caption'] ?? entry['label'] ?? '').toString().trim();
          out.add({'src': s, 'caption': cap});
        }
      }
    }

    for (final k in ['image', 'image_url', 'picture']) {
      if (raw[k] != null) addOne(raw[k]);
    }
    for (final k in ['images', 'pictures']) {
      if (raw[k] is List) {
        for (final el in raw[k] as List) {
          addOne(el);
        }
      }
    }
    return out;
  }

  String _extractItemImage(dynamic item) {
    if (item is! Map) return '';
    for (final k in ['image', 'image_url', 'picture', 'url', 'src']) {
      final v = (item[k] ?? '').toString().trim();
      if (_looksLikeImagePath(v)) return v;
    }
    return '';
  }

  void _showZoomedImage(String src) {
    final resolved = _resolveImageUrl(src);
    final isAsset = resolved.startsWith('assets/');
    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: Colors.black,
        insetPadding: const EdgeInsets.all(12),
        child: Stack(
          children: [
            InteractiveViewer(
              minScale: 0.8,
              maxScale: 4.0,
              child: Center(
                child: isAsset
                    ? Image.asset(resolved, fit: BoxFit.contain)
                    : Image.network(resolved, fit: BoxFit.contain),
              ),
            ),
            Positioned(
              top: 8,
              right: 8,
              child: IconButton(
                style: IconButton.styleFrom(backgroundColor: Colors.black54),
                icon: const Icon(Icons.close_rounded, color: Colors.white),
                onPressed: () => Navigator.pop(ctx),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildExerciseImageWidget(String src, {String? caption, double maxHeight = 230}) {
    final resolved = _resolveImageUrl(src);
    final isAsset = resolved.startsWith('assets/');

    Widget imageFallback(Object err) => Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFCBD5E1)),
          ),
          child: Row(
            children: [
              const Icon(Icons.broken_image_outlined, color: _textSecondary, size: 22),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Không tải được ảnh: $src',
                  style: const TextStyle(fontSize: 12, color: _textSecondary),
                ),
              ),
            ],
          ),
        );

    return GestureDetector(
      onTap: () => _showZoomedImage(src),
      child: Container(
        width: double.infinity,
        decoration: BoxDecoration(
          color: const Color(0xFFF8FAFC),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFBFDBFE)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ConstrainedBox(
              constraints: BoxConstraints(maxHeight: maxHeight),
              child: isAsset
                  ? Image.asset(resolved, fit: BoxFit.contain, errorBuilder: (_, e, _) => imageFallback(e))
                  : Image.network(
                      resolved,
                      fit: BoxFit.contain,
                      loadingBuilder: (_, child, progress) {
                        if (progress == null) return child;
                        return const SizedBox(
                          height: 120,
                          child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                        );
                      },
                      errorBuilder: (_, e, _) => imageFallback(e),
                    ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              color: const Color(0xFFEFF6FF),
              child: Row(
                children: [
                  const Icon(Icons.zoom_in_rounded, size: 15, color: _primaryBlue),
                  const SizedBox(width: 5),
                  Expanded(
                    child: Text(
                      caption != null && caption.isNotEmpty
                          ? '$caption • Chạm vào ảnh để phóng to'
                          : 'Chạm vào ảnh để phóng to',
                      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: _primaryBlue),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAnswerFeedbackBox({
    required bool isUserCorrect,
    required bool isUserAnswered,
    required String userAnswer,
    required String displayCorrect,
    String? translation,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: isUserCorrect
            ? const Color(0xFFF0FDF8)
            : isUserAnswered
                ? const Color(0xFFFFF1F2)
                : const Color(0xFFFFFBEB),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: isUserCorrect
              ? const Color(0xFFA7F3D0)
              : isUserAnswered
                  ? const Color(0xFFFECDD3)
                  : const Color(0xFFFDE68A),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                isUserCorrect
                    ? Icons.check_circle_rounded
                    : isUserAnswered
                        ? Icons.cancel_rounded
                        : Icons.info_outline_rounded,
                size: 16,
                color: isUserCorrect
                    ? const Color(0xFF059669)
                    : isUserAnswered
                        ? const Color(0xFFDC2626)
                        : const Color(0xFFD97706),
              ),
              const SizedBox(width: 6),
              Text(
                isUserCorrect
                    ? 'Chính xác!'
                    : isUserAnswered
                        ? 'Chưa đúng'
                        : 'Chưa trả lời',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w900,
                  color: isUserCorrect
                      ? const Color(0xFF059669)
                      : isUserAnswered
                          ? const Color(0xFFDC2626)
                          : const Color(0xFFB45309),
                ),
              ),
            ],
          ),
          if (isUserAnswered && !isUserCorrect) ...[
            const SizedBox(height: 4),
            Text(
              'Bạn đã chọn/điền: $userAnswer',
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: Color(0xFFDC2626),
              ),
            ),
          ],
          const SizedBox(height: 3),
          Text(
            'Đáp án chuẩn: $displayCorrect',
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w800,
              color: Color(0xFF059669),
            ),
          ),
          if (translation != null && translation.trim().isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              'Dịch: ${translation.trim()}',
              style: const TextStyle(
                fontSize: 12.5,
                fontStyle: FontStyle.italic,
                color: _textSecondary,
                height: 1.35,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildPronunciationGroupsWidget({
    required Map<String, dynamic> groups,
    required String prefixKey,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 12),
        const Text(
          'Bấm loa để nghe máy đọc mẫu, sau đó bấm Micro để tự đọc lại và kiểm tra:',
          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _textSecondary),
        ),
        const SizedBox(height: 10),
        for (final entry in groups.entries) ...[
          Builder(
            builder: (_) {
              final soundLabel = entry.key.toString();
              final rawList = entry.value is List ? entry.value as List : const [];
              final wordList = rawList.map((e) => e.toString().trim()).where((s) => s.isNotEmpty).toList();
              final groupKey = '${prefixKey}_grp_$soundLabel';

              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFBFDBFE)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: _primaryBlue,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            'Âm $soundLabel',
                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: Colors.white),
                          ),
                        ),
                        if (wordList.isNotEmpty)
                          GestureDetector(
                            onTap: () => _toggleSpeak(groupKey, wordList.join(', ')),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(
                                color: _playingKey == groupKey ? const Color(0xFFDC2626) : const Color(0xFFEFF6FF),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(
                                  color: _playingKey == groupKey ? const Color(0xFFDC2626) : const Color(0xFF93C5FD),
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    _playingKey == groupKey ? Icons.stop_rounded : Icons.volume_up_rounded,
                                    size: 16,
                                    color: _playingKey == groupKey ? Colors.white : _primaryBlue,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    _playingKey == groupKey ? 'Dừng' : 'Nghe tất cả',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                      color: _playingKey == groupKey ? Colors.white : _primaryBlue,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    for (int wIdx = 0; wIdx < wordList.length; wIdx++) ...[
                      Builder(
                        builder: (_) {
                          final word = wordList[wIdx];
                          final wKey = '${prefixKey}_grp_${soundLabel}_w_$wIdx';
                          final isPlayingSample = _playingKey == wKey;
                          final isRecordingThis = _recordingWordKey == wKey;
                          final isEvaluatingThis = _evaluatingWordKey == wKey;
                          final isPlayingSelf = _playingKey == '${wKey}_self';
                          final hasRecorded = _recordedWordPaths.containsKey(wKey);
                          final aiScore = _recordedWordScores[wKey];
                          final aiFeedback = _recordedWordFeedback[wKey];

                          return Container(
                            margin: const EdgeInsets.only(bottom: 7),
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(11),
                              border: Border.all(
                                color: isRecordingThis ? const Color(0xFFDC2626) : const Color(0xFFE2E8F0),
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        word,
                                        style: const TextStyle(
                                          fontSize: 14.5,
                                          fontWeight: FontWeight.w800,
                                          color: _textPrimary,
                                        ),
                                      ),
                                    ),
                                    GestureDetector(
                                      onTap: () => _toggleSpeak(wKey, word),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
                                        decoration: BoxDecoration(
                                          color: isPlayingSample ? _primaryBlue : const Color(0xFFEFF6FF),
                                          borderRadius: BorderRadius.circular(8),
                                        ),
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Icon(
                                              isPlayingSample ? Icons.stop_rounded : Icons.volume_up_rounded,
                                              size: 16,
                                              color: isPlayingSample ? Colors.white : _primaryBlue,
                                            ),
                                            const SizedBox(width: 4),
                                            Text(
                                              'Nghe',
                                              style: TextStyle(
                                                fontSize: 11.5,
                                                fontWeight: FontWeight.w800,
                                                color: isPlayingSample ? Colors.white : _primaryBlue,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 6),
                                    GestureDetector(
                                      onTap: isEvaluatingThis
                                          ? null
                                          : () => _toggleRecordPronunciationWord(wKey, word),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
                                        decoration: BoxDecoration(
                                          color: isRecordingThis
                                              ? const Color(0xFFDC2626)
                                              : const Color(0xFFF0FDF4),
                                          borderRadius: BorderRadius.circular(8),
                                          border: Border.all(
                                            color: isRecordingThis
                                                ? const Color(0xFFDC2626)
                                                : const Color(0xFF86EFAC),
                                          ),
                                        ),
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Icon(
                                              isRecordingThis ? Icons.stop_rounded : Icons.mic_rounded,
                                              size: 16,
                                              color: isRecordingThis ? Colors.white : const Color(0xFF047857),
                                            ),
                                            const SizedBox(width: 4),
                                            Text(
                                              isRecordingThis ? 'Dừng' : 'Đọc lại',
                                              style: TextStyle(
                                                fontSize: 11.5,
                                                fontWeight: FontWeight.w800,
                                                color: isRecordingThis ? Colors.white : const Color(0xFF047857),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                    if (hasRecorded) ...[
                                      const SizedBox(width: 6),
                                      GestureDetector(
                                        onTap: () => _togglePlaySelfRecord(wKey),
                                        child: Container(
                                          padding: const EdgeInsets.all(6),
                                          decoration: BoxDecoration(
                                            color: isPlayingSelf ? _primaryBlue : const Color(0xFFF1F5F9),
                                            borderRadius: BorderRadius.circular(8),
                                          ),
                                          child: Icon(
                                            isPlayingSelf ? Icons.stop_rounded : Icons.play_arrow_rounded,
                                            size: 17,
                                            color: isPlayingSelf ? Colors.white : _textPrimary,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                                if (isEvaluatingThis) ...[
                                  const SizedBox(height: 6),
                                  const Text(
                                    'Đang chấm phát âm AI...',
                                    style: TextStyle(fontSize: 11.5, color: _primaryBlue, fontWeight: FontWeight.w700),
                                  ),
                                ] else if (aiScore != null) ...[
                                  const SizedBox(height: 6),
                                  Text(
                                    'Điểm phát âm: $aiScore/100${aiFeedback != null ? ' • $aiFeedback' : ''}',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w800,
                                      color: aiScore >= 70 ? const Color(0xFF059669) : const Color(0xFFD97706),
                                    ),
                                  ),
                                ] else if (hasRecorded) ...[
                                  const SizedBox(height: 5),
                                  const Text(
                                    'Đã ghi âm giọng đọc của em (bấm ▶ để tự nghe lại)',
                                    style: TextStyle(fontSize: 11.5, color: Color(0xFF059669)),
                                  ),
                                ],
                              ],
                            ),
                          );
                        },
                      ),
                    ],
                  ],
                ),
              );
            },
          ),
        ],
      ],
    );
  }

  Widget _buildCategorizeWidget({
    required Map<String, dynamic> act,
    required String prefixKey,
    required List<String> columns,
    required List<String> sourceWords,
    required Map<String, dynamic>? ansRecord,
  }) {
    final expectedByCol = _extractCategorizeExpected(ansRecord, columns, sourceWords);
    final assignedWords = <String, String>{};
    for (final w in sourceWords) {
      final col = _dragAssignments['${prefixKey}_cat_$w'];
      if (col != null && columns.contains(col)) {
        assignedWords[w] = col;
      }
    }
    final remaining = sourceWords.where((w) => !assignedWords.containsKey(w)).toList();

    Widget buildChip(String w, {bool selected = false, Color? bg, Color? border, Color? textCol}) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
        decoration: BoxDecoration(
          color: bg ?? (selected ? _primaryBlue : Colors.white),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: border ?? (selected ? _primaryBlue : const Color(0xFF93C5FD)),
            width: selected ? 1.6 : 1.0,
          ),
        ),
        child: Text(
          w,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w800,
            color: textCol ?? (selected ? Colors.white : _primaryBlue),
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 12),
        if (!_hasCompletedPractice) ...[
          Text(
            remaining.isEmpty
                ? 'Đã xếp hết từ. Chạm vào từ trong cột để đưa ra ngoài.'
                : 'Kéo từ bên dưới thả vào cột đúng (hoặc chạm từ rồi chạm vào cột):',
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _textSecondary),
          ),
          const SizedBox(height: 8),
        ],
        if (remaining.isNotEmpty) ...[
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFFEFF6FF),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFBFDBFE)),
            ),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final w in remaining)
                  _hasCompletedPractice
                      ? buildChip(w)
                      : Draggable<String>(
                          data: w,
                          feedback: Material(
                            color: Colors.transparent,
                            child: buildChip(w, selected: true),
                          ),
                          childWhenDragging: Opacity(opacity: 0.35, child: buildChip(w)),
                          child: GestureDetector(
                            onTap: () {
                              setState(() {
                                if (_selectedDragScope == prefixKey && _selectedDragToken == w) {
                                  _selectedDragToken = null;
                                  _selectedDragScope = null;
                                } else {
                                  _selectedDragScope = prefixKey;
                                  _selectedDragToken = w;
                                }
                              });
                            },
                            child: buildChip(
                              w,
                              selected: _selectedDragScope == prefixKey && _selectedDragToken == w,
                            ),
                          ),
                        ),
              ],
            ),
          ),
          const SizedBox(height: 10),
        ],
        for (final col in columns) ...[
          Builder(
            builder: (_) {
              final placedHere = sourceWords.where((w) => assignedWords[w] == col).toList();
              final hasSelectionForThisScope =
                  !_hasCompletedPractice && _selectedDragScope == prefixKey && _selectedDragToken != null;

              return DragTarget<String>(
                onWillAcceptWithDetails: (_) => !_hasCompletedPractice,
                onAcceptWithDetails: (details) {
                  setState(() {
                    _dragAssignments['${prefixKey}_cat_${details.data}'] = col;
                    _selectedDragToken = null;
                    _selectedDragScope = null;
                  });
                },
                builder: (ctx, candidateData, _) {
                  final isHovering = candidateData.isNotEmpty;
                  return GestureDetector(
                    onTap: hasSelectionForThisScope
                        ? () {
                            setState(() {
                              _dragAssignments['${prefixKey}_cat_${_selectedDragToken!}'] = col;
                              _selectedDragToken = null;
                              _selectedDragScope = null;
                            });
                          }
                        : null,
                    child: Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(11),
                      decoration: BoxDecoration(
                        color: isHovering
                            ? const Color(0xFFDBEAFE)
                            : (hasSelectionForThisScope ? const Color(0xFFF0F9FF) : const Color(0xFFF8FAFC)),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: isHovering
                              ? _primaryBlue
                              : (hasSelectionForThisScope ? const Color(0xFF60A5FA) : const Color(0xFFCBD5E1)),
                          width: isHovering ? 1.8 : 1.0,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            col,
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900, color: _primaryBlue),
                          ),
                          const SizedBox(height: 6),
                          if (placedHere.isEmpty)
                            Text(
                              hasSelectionForThisScope ? 'Chạm để đặt vào cột "$col"' : 'Chưa có từ nào trong cột này',
                              style: const TextStyle(fontSize: 12, fontStyle: FontStyle.italic, color: _textSecondary),
                            )
                          else
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: [
                                for (final w in placedHere)
                                  GestureDetector(
                                    onTap: _hasCompletedPractice
                                        ? null
                                        : () => setState(() => _dragAssignments.remove('${prefixKey}_cat_$w')),
                                    child: buildChip(
                                      _hasCompletedPractice ? w : '$w  ×',
                                      bg: !_hasCompletedPractice
                                          ? const Color(0xFFE0F2FE)
                                          : (expectedByCol[col]?.contains(w) == true
                                              ? const Color(0xFFDCFCE7)
                                              : const Color(0xFFFEE2E2)),
                                      border: !_hasCompletedPractice
                                          ? const Color(0xFF38BDF8)
                                          : (expectedByCol[col]?.contains(w) == true
                                              ? const Color(0xFF16A34A)
                                              : const Color(0xFFDC2626)),
                                      textCol: !_hasCompletedPractice
                                          ? _textPrimary
                                          : (expectedByCol[col]?.contains(w) == true
                                              ? const Color(0xFF166534)
                                              : const Color(0xFF991B1B)),
                                    ),
                                  ),
                              ],
                            ),
                        ],
                      ),
                    ),
                  );
                },
              );
            },
          ),
        ],
      ],
    );
  }

  Widget _buildMatchingWidget({
    required Map<String, dynamic> act,
    required String prefixKey,
    required List<Map<String, String>> leftItems,
    required List<Map<String, String>> rightChoices,
    required Map<String, dynamic>? ansRecord,
    required String actType,
  }) {
    final assignedRightLabels = <String>{
      for (final l in leftItems)
        if ((_dragAssignments['${prefixKey}_match_${l['id']}'] ?? '').isNotEmpty)
          _dragAssignments['${prefixKey}_match_${l['id']}']!,
    };
    final poolChoices = rightChoices.where((r) => !assignedRightLabels.contains(r['label'])).toList();

    Widget buildChoiceChip(String label, {bool selected = false}) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? _primaryBlue : Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: selected ? _primaryBlue : const Color(0xFF93C5FD),
            width: selected ? 1.6 : 1.0,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w800,
            color: selected ? Colors.white : _primaryBlue,
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 12),
        if (!_hasCompletedPractice)
          Text(
            poolChoices.isEmpty
                ? 'Đã ghép hết cặp. Chạm vào ô đã ghép để gỡ ra.'
                : 'Kéo đáp án bên dưới thả vào câu tương ứng (hoặc chạm để chọn rồi chạm vào ô ghép):',
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _textSecondary),
          ),
        if (poolChoices.isNotEmpty) ...[
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFFEFF6FF),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFBFDBFE)),
            ),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final r in poolChoices)
                  _hasCompletedPractice
                      ? buildChoiceChip(r['label']!)
                      : Draggable<String>(
                          data: r['label']!,
                          feedback: Material(
                            color: Colors.transparent,
                            child: ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 260),
                              child: buildChoiceChip(r['label']!, selected: true),
                            ),
                          ),
                          childWhenDragging: Opacity(opacity: 0.35, child: buildChoiceChip(r['label']!)),
                          child: GestureDetector(
                            onTap: () {
                              setState(() {
                                if (_selectedDragScope == prefixKey && _selectedDragToken == r['label']) {
                                  _selectedDragToken = null;
                                  _selectedDragScope = null;
                                } else {
                                  _selectedDragScope = prefixKey;
                                  _selectedDragToken = r['label'];
                                }
                              });
                            },
                            child: buildChoiceChip(
                              r['label']!,
                              selected: _selectedDragScope == prefixKey && _selectedDragToken == r['label'],
                            ),
                          ),
                        ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 10),
        for (final l in leftItems) ...[
          Builder(
            builder: (_) {
              final lId = l['id']!;
              final chosen = _dragAssignments['${prefixKey}_match_$lId'] ?? '';
              final displayCorrect = _extractItemAnswer(ansRecord, lId, false, actType: actType);
              final isUserAnswered = chosen.isNotEmpty;
              final isUserCorrect = _hasCompletedPractice &&
                  displayCorrect.isNotEmpty &&
                  _isAnswerMatch(
                    userAnswer: chosen,
                    correctAnswer: displayCorrect,
                    isTf: false,
                    hasOptions: false,
                  );
              final hasPendingTap =
                  !_hasCompletedPractice && _selectedDragScope == prefixKey && _selectedDragToken != null;

              return DragTarget<String>(
                onWillAcceptWithDetails: (_) => !_hasCompletedPractice,
                onAcceptWithDetails: (details) {
                  setState(() {
                    _dragAssignments['${prefixKey}_match_$lId'] = details.data;
                    _selectedDragToken = null;
                    _selectedDragScope = null;
                  });
                },
                builder: (ctx, candidateData, _) {
                  final isHovering = candidateData.isNotEmpty;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(11),
                    decoration: BoxDecoration(
                      color: isHovering ? const Color(0xFFDBEAFE) : const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: isHovering ? _primaryBlue : const Color(0xFFE2E8F0),
                        width: isHovering ? 1.8 : 1.0,
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l['label']!,
                          style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: _textPrimary),
                        ),
                        const SizedBox(height: 7),
                        GestureDetector(
                          onTap: _hasCompletedPractice
                              ? null
                              : () {
                                  setState(() {
                                    if (hasPendingTap) {
                                      _dragAssignments['${prefixKey}_match_$lId'] = _selectedDragToken!;
                                      _selectedDragToken = null;
                                      _selectedDragScope = null;
                                    } else if (chosen.isNotEmpty) {
                                      _dragAssignments.remove('${prefixKey}_match_$lId');
                                    }
                                  });
                                },
                          child: Container(
                            width: double.infinity,
                            padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
                            decoration: BoxDecoration(
                              color: chosen.isNotEmpty
                                  ? const Color(0xFFE0F2FE)
                                  : (hasPendingTap ? const Color(0xFFF0F9FF) : Colors.white),
                              borderRadius: BorderRadius.circular(9),
                              border: Border.all(
                                color: chosen.isNotEmpty
                                    ? const Color(0xFF38BDF8)
                                    : (hasPendingTap ? _primaryBlue : const Color(0xFFCBD5E1)),
                              ),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    chosen.isNotEmpty
                                        ? chosen
                                        : (hasPendingTap ? 'Chạm để ghép đáp án đang chọn' : 'Kéo đáp án vào đây...'),
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: chosen.isNotEmpty ? FontWeight.w800 : FontWeight.w500,
                                      color: chosen.isNotEmpty ? _textPrimary : _textSecondary,
                                    ),
                                  ),
                                ),
                                if (chosen.isNotEmpty && !_hasCompletedPractice)
                                  const Icon(Icons.close_rounded, size: 16, color: _textSecondary),
                              ],
                            ),
                          ),
                        ),
                        if (_hasCompletedPractice && displayCorrect.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          _buildAnswerFeedbackBox(
                            isUserCorrect: isUserCorrect,
                            isUserAnswered: isUserAnswered,
                            userAnswer: chosen,
                            displayCorrect: displayCorrect,
                            translation: _extractItemTranslation(ansRecord, lId),
                          ),
                        ],
                      ],
                    ),
                  );
                },
              );
            },
          ),
        ],
      ],
    );
  }

  Widget _buildOrderingWidget({
    required Map<String, dynamic> act,
    required String prefixKey,
  }) {
    final items = act['items'] is List ? act['items'] as List : [];
    final scopeKey = '${prefixKey}_order';
    final currentOrder = _orderedTokens.putIfAbsent(
      scopeKey,
      () => items.asMap().entries.map((e) {
        final raw = e.value;
        if (raw is Map) {
          final id = (raw['id'] ?? '${e.key + 1}').toString();
          final txt = (raw['text'] ?? '').toString();
          return '$id. $txt';
        }
        return raw.toString();
      }).toList(),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 10),
        if (!_hasCompletedPractice)
          const Text(
            'Dùng mũi tên lên/xuống để sắp xếp đúng thứ tự:',
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _textSecondary),
          ),
        const SizedBox(height: 8),
        for (int i = 0; i < currentOrder.length; i++)
          Container(
            margin: const EdgeInsets.only(bottom: 7),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: const Color(0xFFF8FAFC),
              borderRadius: BorderRadius.circular(11),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 12,
                  backgroundColor: _primaryBlue,
                  child: Text(
                    '${i + 1}',
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Colors.white),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    currentOrder[i],
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: _textPrimary),
                  ),
                ),
                if (!_hasCompletedPractice) ...[
                  IconButton(
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(minWidth: 30, minHeight: 30),
                    icon: const Icon(Icons.arrow_upward_rounded, size: 18),
                    color: i == 0 ? const Color(0xFFCBD5E1) : _primaryBlue,
                    onPressed: i == 0
                        ? null
                        : () => setState(() {
                              final tmp = currentOrder[i - 1];
                              currentOrder[i - 1] = currentOrder[i];
                              currentOrder[i] = tmp;
                            }),
                  ),
                  IconButton(
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(minWidth: 30, minHeight: 30),
                    icon: const Icon(Icons.arrow_downward_rounded, size: 18),
                    color: i == currentOrder.length - 1 ? const Color(0xFFCBD5E1) : _primaryBlue,
                    onPressed: i == currentOrder.length - 1
                        ? null
                        : () => setState(() {
                              final tmp = currentOrder[i + 1];
                              currentOrder[i + 1] = currentOrder[i];
                              currentOrder[i] = tmp;
                            }),
                  ),
                ],
              ],
            ),
          ),
      ],
    );
  }

  Widget _buildTickTableMatrix({
    required Map<String, dynamic> act,
    required String prefixKey,
    required String type,
    required Map<String, dynamic>? ansRecord,
  }) {
    final rows = type == 'reading_tick_table'
        ? (act['statements'] is List ? act['statements'] as List : [])
        : (act['programmes'] is List ? act['programmes'] as List : []);
    final colNames = type == 'reading_tick_table'
        ? ((act['programmes'] is List ? act['programmes'] as List : [])
            .map((p) => p is Map ? (p['name'] ?? '').toString() : p.toString())
            .where((s) => s.isNotEmpty)
            .toList())
        : ((act['channels'] is List ? act['channels'] as List : []).map((c) => c.toString()).toList());

    final programmes = type == 'reading_tick_table' && act['programmes'] is List
        ? act['programmes'] as List
        : const [];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (programmes.isNotEmpty) ...[
          const SizedBox(height: 10),
          for (final p in programmes)
            if (p is Map)
              Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(11),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFBFDBFE)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (p['name'] ?? '').toString(),
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: _primaryBlue),
                    ),
                    if ((p['text'] ?? '').toString().isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        (p['text'] ?? '').toString(),
                        style: const TextStyle(fontSize: 13, color: _textPrimary, height: 1.4),
                      ),
                    ],
                  ],
                ),
              ),
        ],
        const SizedBox(height: 10),
        for (int rIdx = 0; rIdx < rows.length; rIdx++) ...[
          Builder(
            builder: (_) {
              final r = rows[rIdx];
              final rId = r is Map ? (r['id'] ?? (rIdx + 1)) : (rIdx + 1);
              final label = r is Map ? (r['text'] ?? r['statement'] ?? '').toString() : r.toString();
              final tblKey = '${prefixKey}_tbl_$rId';
              final selected = _multiChoiceAnswers.putIfAbsent(tblKey, () => <String>{});
              final displayCorrect = _extractItemAnswer(ansRecord, rId, false, actType: type);
              final expectedCols = displayCorrect
                  .split(',')
                  .map((e) => e.trim().toLowerCase())
                  .where((e) => e.isNotEmpty)
                  .toSet();
              final userCols = selected.map((e) => e.trim().toLowerCase()).toSet();
              final isUserCorrect = _hasCompletedPractice &&
                  expectedCols.isNotEmpty &&
                  expectedCols.length == userCols.length &&
                  expectedCols.containsAll(userCols);

              return Container(
                margin: const EdgeInsets.only(bottom: 9),
                padding: const EdgeInsets.all(11),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      r is Map ? '$rId. $label' : '${rIdx + 1}. $label',
                      style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: _textPrimary),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final cName in colNames)
                          GestureDetector(
                            onTap: _hasCompletedPractice
                                ? null
                                : () {
                                    setState(() {
                                      if (selected.contains(cName)) {
                                        selected.remove(cName);
                                      } else {
                                        selected.add(cName);
                                      }
                                    });
                                  },
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
                              decoration: BoxDecoration(
                                color: selected.contains(cName) ? _primaryBlue : Colors.white,
                                borderRadius: BorderRadius.circular(9),
                                border: Border.all(
                                  color: selected.contains(cName) ? _primaryBlue : const Color(0xFFCBD5E1),
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    selected.contains(cName)
                                        ? Icons.check_box_rounded
                                        : Icons.check_box_outline_blank_rounded,
                                    size: 16,
                                    color: selected.contains(cName) ? Colors.white : _textSecondary,
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    cName,
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w800,
                                      color: selected.contains(cName) ? Colors.white : _textPrimary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                    if (_hasCompletedPractice && displayCorrect.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      _buildAnswerFeedbackBox(
                        isUserCorrect: isUserCorrect,
                        isUserAnswered: selected.isNotEmpty,
                        userAnswer: selected.join(', '),
                        displayCorrect: displayCorrect,
                      ),
                    ],
                  ],
                ),
              );
            },
          ),
        ],
      ],
    );
  }

  Widget _buildActivityCard(
    Map<String, dynamic> act,
    String prefixKey, {
    List parentActivities = const [],
  }) {
    final number = int.tryParse((act['number'] ?? '').toString());
    final type = (act['type'] ?? '').toString();
    final instruction = (act['instruction'] ?? '').toString().trim();
    final lines = act['lines'] is List ? act['lines'] as List : [];
    final items = _extractActivityItems(act);
    final wordBox = act['word_box'] is List ? act['word_box'] as List : [];
    final words = act['words'] is List ? act['words'] as List : [];
    final sentences = act['sentences'] is List ? act['sentences'] as List : [];
    final prompts = act['prompts'] is List ? act['prompts'] as List : [];
    final pairs = act['pairs'] is List ? act['pairs'] as List : [];
    final poems = act['poems'] is List ? act['poems'] as List : [];
    final groups = act['groups'] is Map
        ? Map<String, dynamic>.from(act['groups'] as Map)
        : <String, dynamic>{};
    final ansRecord = _findAnswerFor(number);

    final categorizeCols = _isCategorizeType(type) && act['columns'] is List
        ? (act['columns'] as List).map((e) => e.toString()).toList()
        : <String>[];
    final categorizeWords = categorizeCols.isNotEmpty
        ? _resolveCategorizeWords(act, parentActivities)
        : <String>[];
    final hasInteractiveCategorize = categorizeCols.isNotEmpty && categorizeWords.isNotEmpty;

    final matchData = _isMatchingType(type) ? _normalizeMatchingData(act) : null;
    final hasInteractiveMatching = matchData != null && matchData.left.isNotEmpty;
    final isOrdering = type == 'ordering' && items.isNotEmpty;
    final isWordOrdering = type == 'word_ordering' && items.isNotEmpty;
    final isTickTableMatrix = type == 'reading_tick_table' || type == 'tick_table_listening';
    final isCircleItems = type == 'circle_items' && items.isNotEmpty;
    final activityEmail = act['email'] is Map ? Map<String, dynamic>.from(act['email'] as Map) : null;
    final activityStudents = act['students'] is List ? act['students'] as List : const [];
    final activityAudio = _extractAudioSource(act);
    final activityImages = _extractImagesFromMap(act);
    final numberedPictures = act['numbered_pictures'] is List ? act['numbered_pictures'] as List : const [];
    final isPictureBlankActivity = items.isEmpty && !hasInteractiveMatching && numberedPictures.isNotEmpty;
    final exampleText = act['example'] is String ? act['example'].toString().trim() : '';
    final exampleDialogue = act['example'] is List ? act['example'] as List : const [];
    final tableColumns = act['table_columns'] is List
        ? (act['table_columns'] as List).map((e) => e.toString().trim()).where((e) => e.isNotEmpty).toList()
        : <String>[];

    final passageText = _extractPassageText(act);
    final passageBlankIds = items.isEmpty && lines.isEmpty && passageText.isNotEmpty
        ? _extractTextBlankIds(passageText)
        : <String>[];
    final hasAnyInlineBlanks = hasInteractiveMatching ||
        isTickTableMatrix ||
        isPictureBlankActivity ||
        pairs.isNotEmpty ||
        (items.isNotEmpty && !isOrdering && !isCircleItems) ||
        _collectActivityBlankIds(act).isNotEmpty;

    final fullDialogueText = lines
        .whereType<Map>()
        .map((l) {
          final speaker = l['speaker']?.toString().trim() ?? '';
          final text = l['text']?.toString().trim() ?? '';
          if (text.isEmpty) return '';
          return speaker.isNotEmpty ? '$speaker: $text' : text;
        })
        .where((t) => t.isNotEmpty)
        .join(' ');

  String _extractHintSampleText(Map<String, dynamic> act) {
    final items = _extractActivityItems(act);
    final parts = <String>[];
    for (int i = 0; i < items.length && i < 2; i++) {
      final item = items[i];
      if (item is Map) {
        final t = (item['statement'] ??
                item['text'] ??
                item['question'] ??
                item['description'] ??
                item['cues'] ??
                '')
            .toString()
            .trim();
        if (t.isNotEmpty) parts.add(t);
      } else {
        final t = item.toString().trim();
        if (t.isNotEmpty) parts.add(t);
      }
    }
    return parts.join(' | ');
  }

  Map<String, dynamic> _buildLocalFallbackHint(String instruction) {
    final relatedGrammar = _grammarList.take(3).whereType<Map>().map((g) {
      return {
        'title': g['title']?.toString() ?? 'Ngữ pháp',
        'formula': g['formula']?.toString() ?? '',
        'signals': g['signals']?.toString(),
      };
    }).toList();

    final relatedVocab = _vocabList.take(5).whereType<Map>().map((v) {
      return {
        'word': v['word']?.toString() ?? '',
        'meaning': v['meaning']?.toString() ?? '',
      };
    }).toList();

    final tip = relatedGrammar.isNotEmpty
        ? 'Ôn lại công thức: ${relatedGrammar.map((g) => '${g['title']} (${g['formula']})').join(' • ')}'
        : 'Đọc kỹ yêu cầu "${instruction.isNotEmpty ? instruction : widget.unitTitle}" và vận dụng từ vựng trọng tâm của bài.';

    return {
      'source': 'rule',
      'knowledgeTip': tip,
      'howToDoSteps': [
        'Đọc kỹ yêu cầu đề bài và chú ý các từ khóa chính hoặc ví dụ mẫu.',
        'Xác định loại từ cần điền/chọn hoặc thì ngữ pháp dựa vào dấu hiệu nhận biết.',
        'Đối chiếu lại với phần Ngữ pháp và Từ vựng trong bài trước khi chốt đáp án.',
      ],
      'keywords': <String>[],
      'relatedGrammar': relatedGrammar,
      'relatedVocab': relatedVocab,
    };
  }

  Future<void> _showActivityHintSheet({
    required Map<String, dynamic> act,
    required int? number,
    required String type,
    required String instruction,
  }) async {
    final sampleText = _extractHintSampleText(act);

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) {
        final future = LessonService.getActivityHint(
          lessonId: widget.lessonId,
          activityNumber: number,
          activityType: type,
          instruction: instruction,
          questionText: sampleText,
        );

        return FutureBuilder<Map<String, dynamic>>(
          future: future,
          builder: (ctx, snap) {
            final colors = AppThemeColors.of(ctx);
            final isLoading = snap.connectionState == ConnectionState.waiting;
            Map<String, dynamic>? hintData;
            if (!isLoading) {
              final res = snap.data;
              if (res != null && res['success'] == true && res['data'] is Map<String, dynamic>) {
                hintData = res['data'] as Map<String, dynamic>;
              } else {
                hintData = _buildLocalFallbackHint(instruction);
              }
            }

            final isAi = hintData?['source'] == 'ai';
            final knowledgeTip = hintData?['knowledgeTip']?.toString() ?? '';
            final steps = hintData?['howToDoSteps'] is List
                ? (hintData!['howToDoSteps'] as List).map((e) => e.toString()).toList()
                : <String>[];
            final keywords = hintData?['keywords'] is List
                ? (hintData!['keywords'] as List).map((e) => e.toString()).toList()
                : <String>[];
            final relatedGrammar = hintData?['relatedGrammar'] is List
                ? (hintData!['relatedGrammar'] as List).whereType<Map>().toList()
                : <Map>[];
            final relatedVocab = hintData?['relatedVocab'] is List
                ? (hintData!['relatedVocab'] as List).whereType<Map>().toList()
                : <Map>[];

            return Container(
              constraints: BoxConstraints(
                maxHeight: MediaQuery.of(ctx).size.height * 0.82,
              ),
              decoration: BoxDecoration(
                color: colors.card,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
                border: Border(top: BorderSide(color: colors.border)),
              ),
              child: SafeArea(
                top: false,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const SizedBox(height: 10),
                    Container(
                      width: 42,
                      height: 4,
                      decoration: BoxDecoration(
                        color: colors.border,
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 14, 14, 10),
                      child: Row(
                        children: [
                          Container(
                            width: 36,
                            height: 36,
                            decoration: BoxDecoration(
                              color: const Color(0xFFF59E0B).withValues(alpha: 0.16),
                              borderRadius: BorderRadius.circular(11),
                            ),
                            child: const Icon(
                              Icons.lightbulb_rounded,
                              color: Color(0xFFD97706),
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  number != null ? 'Gợi ý làm Bài $number' : 'Gợi ý làm bài',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w900,
                                    color: colors.textPrimary,
                                  ),
                                ),
                                if (!isLoading)
                                  Text(
                                    isAi
                                        ? 'Gợi ý thông minh (AI • Không lộ đáp án)'
                                        : 'Gợi ý kiến thức & phương pháp làm bài',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                      color: colors.textSecondary,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          IconButton(
                            onPressed: () => Navigator.pop(sheetCtx),
                            icon: Icon(Icons.close_rounded, color: colors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                    Divider(height: 1, color: colors.border),
                    Flexible(
                      child: isLoading
                          ? Padding(
                              padding: const EdgeInsets.symmetric(vertical: 42, horizontal: 20),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const CircularProgressIndicator(color: Color(0xFFD97706)),
                                  const SizedBox(height: 14),
                                  Text(
                                    'Đang tổng hợp gợi ý kiến thức & cách làm...',
                                    style: TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      color: colors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            )
                          : SingleChildScrollView(
                              padding: const EdgeInsets.fromLTRB(20, 16, 20, 22),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  if (knowledgeTip.isNotEmpty) ...[
                                    Container(
                                      padding: const EdgeInsets.all(14),
                                      decoration: BoxDecoration(
                                        color: colors.isDark
                                            ? const Color(0xFF78350F).withValues(alpha: 0.25)
                                            : const Color(0xFFFFFBEB),
                                        borderRadius: BorderRadius.circular(14),
                                        border: Border.all(
                                          color: colors.isDark
                                              ? const Color(0xFFF59E0B).withValues(alpha: 0.45)
                                              : const Color(0xFFFDE68A),
                                        ),
                                      ),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            'Kiến thức cần nhớ',
                                            style: TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w900,
                                              color: colors.isDark
                                                  ? const Color(0xFFFCD34D)
                                                  : const Color(0xFF92400E),
                                            ),
                                          ),
                                          const SizedBox(height: 6),
                                          Text(
                                            knowledgeTip,
                                            style: TextStyle(
                                              fontSize: 13,
                                              height: 1.45,
                                              color: colors.textPrimary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(height: 14),
                                  ],
                                  if (steps.isNotEmpty) ...[
                                    Text(
                                      'Cách làm từng bước',
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w900,
                                        color: colors.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    for (int i = 0; i < steps.length; i++) ...[
                                      Container(
                                        margin: const EdgeInsets.only(bottom: 8),
                                        padding: const EdgeInsets.all(12),
                                        decoration: BoxDecoration(
                                          color: colors.subCard,
                                          borderRadius: BorderRadius.circular(12),
                                          border: Border.all(color: colors.border),
                                        ),
                                        child: Row(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Container(
                                              width: 22,
                                              height: 22,
                                              decoration: BoxDecoration(
                                                color: _primaryBlue,
                                                borderRadius: BorderRadius.circular(7),
                                              ),
                                              child: Center(
                                                child: Text(
                                                  '${i + 1}',
                                                  style: const TextStyle(
                                                    fontSize: 11.5,
                                                    fontWeight: FontWeight.w900,
                                                    color: Colors.white,
                                                  ),
                                                ),
                                              ),
                                            ),
                                            const SizedBox(width: 10),
                                            Expanded(
                                              child: Text(
                                                steps[i],
                                                style: TextStyle(
                                                  fontSize: 13,
                                                  height: 1.4,
                                                  color: colors.textPrimary,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                    const SizedBox(height: 6),
                                  ],
                                  if (keywords.isNotEmpty) ...[
                                    Text(
                                      'Từ khóa / Dấu hiệu nhận biết',
                                      style: TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w900,
                                        color: colors.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    Wrap(
                                      spacing: 8,
                                      runSpacing: 8,
                                      children: [
                                        for (final kw in keywords)
                                          Container(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 10,
                                              vertical: 5,
                                            ),
                                            decoration: BoxDecoration(
                                              color: _primaryBlue.withValues(alpha: 0.12),
                                              borderRadius: BorderRadius.circular(8),
                                              border: Border.all(
                                                color: _primaryBlue.withValues(alpha: 0.35),
                                              ),
                                            ),
                                            child: Text(
                                              kw,
                                              style: TextStyle(
                                                fontSize: 12,
                                                fontWeight: FontWeight.w800,
                                                color: colors.isDark
                                                    ? const Color(0xFF93C5FD)
                                                    : _primaryBlue,
                                              ),
                                            ),
                                          ),
                                      ],
                                    ),
                                    const SizedBox(height: 14),
                                  ],
                                  if (relatedGrammar.isNotEmpty) ...[
                                    Text(
                                      'Ngữ pháp liên quan',
                                      style: TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w900,
                                        color: colors.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    for (final g in relatedGrammar)
                                      Container(
                                        margin: const EdgeInsets.only(bottom: 8),
                                        padding: const EdgeInsets.all(12),
                                        decoration: BoxDecoration(
                                          color: colors.subCard,
                                          borderRadius: BorderRadius.circular(12),
                                          border: Border.all(color: colors.border),
                                        ),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              g['title']?.toString() ?? '',
                                              style: TextStyle(
                                                fontSize: 13,
                                                fontWeight: FontWeight.w800,
                                                color: colors.isDark
                                                    ? const Color(0xFF93C5FD)
                                                    : _primaryBlue,
                                              ),
                                            ),
                                            if ((g['formula'] ?? '').toString().isNotEmpty) ...[
                                              const SizedBox(height: 4),
                                              Text(
                                                g['formula'].toString(),
                                                style: TextStyle(
                                                  fontSize: 12.5,
                                                  fontWeight: FontWeight.w700,
                                                  color: colors.textPrimary,
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ),
                                  ],
                                  if (relatedVocab.isNotEmpty) ...[
                                    const SizedBox(height: 6),
                                    Text(
                                      'Từ vựng gợi nhớ',
                                      style: TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w900,
                                        color: colors.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    Wrap(
                                      spacing: 8,
                                      runSpacing: 8,
                                      children: [
                                        for (final v in relatedVocab)
                                          Container(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 10,
                                              vertical: 6,
                                            ),
                                            decoration: BoxDecoration(
                                              color: colors.subCard,
                                              borderRadius: BorderRadius.circular(10),
                                              border: Border.all(color: colors.border),
                                            ),
                                            child: Text(
                                              '${v['word']}: ${v['meaning']}',
                                              style: TextStyle(
                                                fontSize: 12,
                                                fontWeight: FontWeight.w600,
                                                color: colors.textPrimary,
                                              ),
                                            ),
                                          ),
                                      ],
                                    ),
                                  ],
                                ],
                              ),
                            ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppThemeColors.of(context).card,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: _hasCompletedPractice ? const Color(0xFF6EE7B7) : AppThemeColors.of(context).border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (number != null)
                Container(
                  margin: const EdgeInsets.only(right: 10, top: 1),
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                  decoration: BoxDecoration(
                    color: _primaryBlue,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    'Bài $number',
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: Colors.white),
                  ),
                ),
              Expanded(
                child: Text(
                  instruction.isNotEmpty ? instruction : 'Hoạt động thực hành',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppThemeColors.of(context).textPrimary,
                    height: 1.4,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              GestureDetector(
                onTap: () => _showActivityHintSheet(
                  act: act,
                  number: number,
                  type: type,
                  instruction: instruction,
                ),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF59E0B).withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: const Color(0xFFF59E0B).withValues(alpha: 0.45),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.lightbulb_outline_rounded,
                        size: 15,
                        color: Color(0xFFD97706),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'Gợi ý',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w800,
                          color: AppThemeColors.of(context).isDark
                              ? const Color(0xFFFCD34D)
                              : const Color(0xFFB45309),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              if (type == 'dialogue' && fullDialogueText.isNotEmpty) ...[
                const SizedBox(width: 8),
                GestureDetector(
                  onTap: () => _toggleSpeak('${prefixKey}_full', fullDialogueText),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: _playingKey == '${prefixKey}_full' ? const Color(0xFFDC2626) : _primaryBlue,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          _playingKey == '${prefixKey}_full' ? Icons.stop_rounded : Icons.volume_up_rounded,
                          size: 16,
                          color: Colors.white,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          _playingKey == '${prefixKey}_full' ? 'Dừng' : 'Nghe bài',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Colors.white),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),

          if (activityAudio.isNotEmpty) ...[
            const SizedBox(height: 12),
            _buildAudioPlayerWidget(activityAudio, '${prefixKey}_mp3'),
          ],

          if (activityEmail != null) ...[
            const SizedBox(height: 12),
            _buildEmailCardWidget(activityEmail, '${prefixKey}_email'),
          ],

          if (activityStudents.isNotEmpty) ...[
            const SizedBox(height: 12),
            for (int stIdx = 0; stIdx < activityStudents.length; stIdx++) ...[
              Builder(
                builder: (_) {
                  final st = activityStudents[stIdx];
                  final stText = st is Map
                      ? '${st['id'] ?? stIdx + 1}. ${(st['text'] ?? '').toString().trim()}'
                      : '${stIdx + 1}. $st';
                  return Container(
                    width: double.infinity,
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(11),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Text(
                      stText,
                      style: const TextStyle(fontSize: 13, color: _textPrimary, height: 1.4),
                    ),
                  );
                },
              ),
            ],
          ],

          if (activityImages.isNotEmpty) ...[
            const SizedBox(height: 12),
            for (final img in activityImages) ...[
              _buildExerciseImageWidget(img['src']!, caption: img['caption']),
              const SizedBox(height: 8),
            ],
          ],

          if (exampleText.isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0xFFFFFBEB),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFFDE68A)),
              ),
              child: Text(
                'Ví dụ: $exampleText',
                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: Color(0xFF92400E)),
              ),
            ),
          ],

          if (tableColumns.isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  for (final col in tableColumns)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFFEFF6FF),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: const Color(0xFFBFDBFE)),
                      ),
                      child: Text(
                        col,
                        style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: _primaryBlue),
                      ),
                    ),
                ],
              ),
            ),
          ],

          if (exampleDialogue.isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(11),
              decoration: BoxDecoration(
                color: const Color(0xFFFFFBEB),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFFDE68A)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Ví dụ mẫu:',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: Color(0xFF92400E)),
                  ),
                  const SizedBox(height: 6),
                  for (final ex in exampleDialogue)
                    if (ex is Map)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 3),
                        child: Text(
                          '${ex['speaker'] != null ? '${ex['speaker']}: ' : ''}${ex['text'] ?? ''}',
                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: _textPrimary, height: 1.35),
                        ),
                      )
                    else
                      Padding(
                        padding: const EdgeInsets.only(bottom: 3),
                        child: Text(
                          ex.toString(),
                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: _textPrimary, height: 1.35),
                        ),
                      ),
                ],
              ),
            ),
          ],

          if (lines.isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppThemeColors.of(context).subCard,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppThemeColors.of(context).border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (int lIdx = 0; lIdx < lines.length; lIdx++) ...[
                    Builder(
                      builder: (_) {
                        final line = lines[lIdx];
                        if (line is! Map) return const SizedBox.shrink();
                        final stage = line['stage_direction']?.toString() ?? '';
                        final speaker = line['speaker']?.toString() ?? '';
                        final text = line['text']?.toString() ?? '';
                        final lineKey = '${prefixKey}_line_$lIdx';
                        final speakLine = speaker.trim().isNotEmpty ? '${speaker.trim()}: $text' : text;

                        if (stage.isNotEmpty) {
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Text(
                              stage,
                              style: TextStyle(
                                fontSize: 12.5,
                                fontStyle: FontStyle.italic,
                                color: AppThemeColors.of(context).textSecondary,
                              ),
                            ),
                          );
                        }

                        final lineBlankIds = _extractLineBlankIds(text, type);
                        final ansRecord = lineBlankIds.isNotEmpty ? _findAnswerFor(number) : null;

                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  GestureDetector(
                                    onTap: () => _toggleSpeak(lineKey, speakLine),
                                    child: Padding(
                                      padding: const EdgeInsets.only(right: 8, top: 2),
                                      child: Icon(
                                        _playingKey == lineKey ? Icons.stop_circle_rounded : Icons.volume_up_rounded,
                                        size: 18,
                                        color: _primaryBlue,
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: RichText(
                                      text: TextSpan(
                                        style: TextStyle(
                                          fontSize: 13.5,
                                          color: AppThemeColors.of(context).textPrimary,
                                          height: 1.45,
                                        ),
                                        children: [
                                          if (speaker.isNotEmpty)
                                            TextSpan(
                                              text: '$speaker: ',
                                              style: TextStyle(
                                                fontWeight: FontWeight.w900,
                                                color: AppThemeColors.of(context).isDark
                                                    ? const Color(0xFF60A5FA)
                                                    : _primaryBlue,
                                              ),
                                            ),
                                          TextSpan(text: text),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              for (final blankId in lineBlankIds) ...[
                                Builder(
                                  builder: (_) {
                                    final itemKey = '${prefixKey}_item_$blankId';
                                    final displayCorrect = _extractItemAnswer(ansRecord, blankId, false);
                                    final userAnswer = _getController(itemKey).text.trim();
                                    final isUserAnswered = userAnswer.isNotEmpty;
                                    final isUserCorrect = _hasCompletedPractice &&
                                        displayCorrect.isNotEmpty &&
                                        _isAnswerMatch(
                                          userAnswer: userAnswer,
                                          correctAnswer: displayCorrect,
                                          isTf: false,
                                          hasOptions: false,
                                        );

                                    return Padding(
                                      padding: const EdgeInsets.only(left: 26, top: 8),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          TextField(
                                            controller: _getController(itemKey),
                                            enabled: !_hasCompletedPractice,
                                            decoration: InputDecoration(
                                              filled: true,
                                              fillColor: Colors.white,
                                              hintText: 'Nhập đáp án câu $blankId...',
                                              hintStyle: const TextStyle(fontSize: 12.5, color: _textSecondary),
                                              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                                              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                                            ),
                                          ),
                                          if (_hasCompletedPractice && displayCorrect.isNotEmpty) ...[
                                            const SizedBox(height: 8),
                                            _buildAnswerFeedbackBox(
                                              isUserCorrect: isUserCorrect,
                                              isUserAnswered: isUserAnswered,
                                              userAnswer: userAnswer,
                                              displayCorrect: displayCorrect,
                                              translation: _extractItemTranslation(ansRecord, blankId),
                                            ),
                                          ],
                                        ],
                                      ),
                                    );
                                  },
                                ),
                              ],
                            ],
                          ),
                        );
                      },
                    ),
                  ],
                ],
              ),
            ),
          ],

          if (hasInteractiveCategorize)
            _buildCategorizeWidget(
              act: act,
              prefixKey: prefixKey,
              columns: categorizeCols,
              sourceWords: categorizeWords,
              ansRecord: ansRecord,
            )
          else if (hasInteractiveMatching)
            _buildMatchingWidget(
              act: act,
              prefixKey: prefixKey,
              leftItems: matchData.left,
              rightChoices: matchData.right,
              ansRecord: ansRecord,
              actType: type,
            )
          else if (isOrdering)
            _buildOrderingWidget(act: act, prefixKey: prefixKey)
          else if (isTickTableMatrix)
            _buildTickTableMatrix(
              act: act,
              prefixKey: prefixKey,
              type: type,
              ansRecord: ansRecord,
            )
          else if (groups.isNotEmpty)
            _buildPronunciationGroupsWidget(
              groups: groups,
              prefixKey: prefixKey,
            ),

          if (poems.isNotEmpty) ...[
            const SizedBox(height: 12),
            for (final poem in poems)
              if (poem is Map)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFBFDBFE)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${poem['title'] ?? 'Poem'} (${poem['author'] ?? ''})',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: _primaryBlue),
                      ),
                      const SizedBox(height: 6),
                      if (poem['lines'] is List)
                        for (final pl in poem['lines'] as List)
                          Text(pl.toString(), style: const TextStyle(fontSize: 13, color: _textPrimary, height: 1.45)),
                    ],
                  ),
                ),
          ],

          if (pairs.isNotEmpty) ...[
            const SizedBox(height: 12),
            for (int pIdx = 0; pIdx < pairs.length; pIdx++) ...[
              Builder(
                builder: (_) {
                  final rawPair = pairs[pIdx];
                  if (rawPair is! Map) return const SizedBox.shrink();
                  final pId = rawPair['id'] ?? (pIdx + 1);
                  final pKey = '${prefixKey}_item_$pId';
                  final opts = rawPair.entries
                      .where((e) => e.key.toString() != 'id')
                      .map((e) => e.value.toString())
                      .toList();
                  final displayCorrect = _extractItemAnswer(ansRecord, pId, false, actType: type);
                  final userAnswer = _choiceAnswers[pKey] ?? '';
                  final isUserCorrect = _hasCompletedPractice &&
                      displayCorrect.isNotEmpty &&
                      _isAnswerMatch(
                        userAnswer: userAnswer,
                        correctAnswer: displayCorrect,
                        isTf: false,
                        hasOptions: true,
                      );

                  return Container(
                    margin: const EdgeInsets.only(bottom: 9),
                    padding: const EdgeInsets.all(11),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              '$pId.',
                              style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900, color: _primaryBlue),
                            ),
                            const SizedBox(width: 10),
                            for (final opt in opts) ...[
                              Expanded(
                                child: GestureDetector(
                                  onTap: _hasCompletedPractice
                                      ? null
                                      : () => setState(() => _choiceAnswers[pKey] = opt),
                                  child: Container(
                                    margin: const EdgeInsets.only(right: 8),
                                    padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 10),
                                    decoration: BoxDecoration(
                                      color: userAnswer == opt ? _primaryBlue : Colors.white,
                                      borderRadius: BorderRadius.circular(10),
                                      border: Border.all(
                                        color: userAnswer == opt ? _primaryBlue : const Color(0xFFCBD5E1),
                                      ),
                                    ),
                                    child: Center(
                                      child: Text(
                                        opt,
                                        style: TextStyle(
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w800,
                                          color: userAnswer == opt ? Colors.white : _textPrimary,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                        if (_hasCompletedPractice && displayCorrect.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          _buildAnswerFeedbackBox(
                            isUserCorrect: isUserCorrect,
                            isUserAnswered: userAnswer.isNotEmpty,
                            userAnswer: userAnswer,
                            displayCorrect: displayCorrect,
                          ),
                        ],
                      ],
                    ),
                  );
                },
              ),
            ],
          ],

          if (wordBox.isNotEmpty && !hasInteractiveCategorize && !hasInteractiveMatching) ...[
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFEFF6FF),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFBFDBFE)),
              ),
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final w in wordBox)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFF93C5FD)),
                      ),
                      child: Text(
                        w.toString(),
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: _primaryBlue),
                      ),
                    ),
                ],
              ),
            ),
          ],

          // Thẻ từ vựng / từ nối dùng Container thuần (tránh lỗi layout của ActionChip)
          if (words.isNotEmpty && !hasInteractiveCategorize && !hasInteractiveMatching) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (int wIdx = 0; wIdx < words.length; wIdx++)
                  GestureDetector(
                    onTap: () => _toggleSpeak('${prefixKey}_word_$wIdx', words[wIdx].toString()),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF8FAFC),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: const Color(0xFFCBD5E1)),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.volume_up_rounded, size: 16, color: _primaryBlue),
                          const SizedBox(width: 6),
                          Text(
                            words[wIdx].toString(),
                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: _textPrimary),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ],

          if (passageText.isNotEmpty && items.isEmpty && lines.isEmpty) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      GestureDetector(
                        onTap: () => _toggleSpeak('${prefixKey}_passage', passageText),
                        child: Icon(
                          _playingKey == '${prefixKey}_passage' ? Icons.stop_circle_rounded : Icons.volume_up_rounded,
                          color: _primaryBlue,
                          size: 20,
                        ),
                      ),
                    ],
                  ),
                  Text(
                    passageText,
                    style: const TextStyle(fontSize: 13.5, color: _textPrimary, height: 1.5),
                  ),
                  if (passageBlankIds.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    for (final blankId in passageBlankIds) ...[
                      Builder(
                        builder: (_) {
                          final itemKey = '${prefixKey}_item_$blankId';
                          final ansRecord = _findAnswerFor(number);
                          final displayCorrect = _extractItemAnswer(ansRecord, blankId, false);
                          final userAnswer = _getController(itemKey).text.trim();
                          final isUserAnswered = userAnswer.isNotEmpty;
                          final isUserCorrect = _hasCompletedPractice &&
                              displayCorrect.isNotEmpty &&
                              _isAnswerMatch(
                                userAnswer: userAnswer,
                                correctAnswer: displayCorrect,
                                isTf: false,
                                hasOptions: false,
                              );

                          return Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                TextField(
                                  controller: _getController(itemKey),
                                  enabled: !_hasCompletedPractice,
                                  decoration: InputDecoration(
                                    filled: true,
                                    fillColor: Colors.white,
                                    hintText: 'Nhập đáp án chỗ trống ($blankId)...',
                                    hintStyle: const TextStyle(fontSize: 12.5, color: _textSecondary),
                                    contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                                  ),
                                ),
                                if (_hasCompletedPractice && displayCorrect.isNotEmpty) ...[
                                  const SizedBox(height: 6),
                                  _buildAnswerFeedbackBox(
                                    isUserCorrect: isUserCorrect,
                                    isUserAnswered: isUserAnswered,
                                    userAnswer: userAnswer,
                                    displayCorrect: displayCorrect,
                                    translation: _extractItemTranslation(ansRecord, blankId),
                                  ),
                                ],
                              ],
                            ),
                          );
                        },
                      ),
                    ],
                  ],
                ],
              ),
            ),
          ],

          if (sentences.isNotEmpty && items.isEmpty) ...[
            const SizedBox(height: 12),
            for (int sIdx = 0; sIdx < sentences.length; sIdx++) ...[
              Builder(
                builder: (_) {
                  final raw = sentences[sIdx];
                  final text = raw is Map
                      ? (raw['text'] ?? raw['sentence'] ?? raw['question'] ?? raw.toString()).toString()
                      : raw.toString();
                  final sKey = '${prefixKey}_sent_$sIdx';
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(11),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        GestureDetector(
                          onTap: () => _toggleSpeak(sKey, text),
                          child: Padding(
                            padding: const EdgeInsets.only(right: 8, top: 2),
                            child: Icon(
                              _playingKey == sKey ? Icons.stop_circle_rounded : Icons.volume_up_rounded,
                              size: 18,
                              color: _primaryBlue,
                            ),
                          ),
                        ),
                        Expanded(
                          child: Text(
                            text,
                            style: const TextStyle(fontSize: 13.5, color: _textPrimary, height: 1.4),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ],
          ],

          if (prompts.isNotEmpty && items.isEmpty) ...[
            const SizedBox(height: 12),
            for (int pIdx = 0; pIdx < prompts.length; pIdx++) ...[
              Builder(
                builder: (_) {
                  final pr = prompts[pIdx];
                  if (pr is! Map) return const SizedBox.shrink();
                  final prId = pr['id'] ?? (pIdx + 1);
                  final cues = (pr['cues'] ?? pr['text'] ?? '').toString().trim();
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(11),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Text(
                      '$prId. $cues',
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: _textPrimary),
                    ),
                  );
                },
              ),
            ],
          ],

          if (isCircleItems) ...[
            const SizedBox(height: 12),
            Builder(
              builder: (_) {
                final cKey = '${prefixKey}_circle';
                final picked = _multiChoiceAnswers.putIfAbsent(cKey, () => <String>{});
                return Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final rawItem in items)
                      GestureDetector(
                        onTap: _hasCompletedPractice
                            ? null
                            : () {
                                final lbl = rawItem.toString();
                                setState(() {
                                  if (picked.contains(lbl)) {
                                    picked.remove(lbl);
                                  } else {
                                    picked.add(lbl);
                                  }
                                });
                              },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: picked.contains(rawItem.toString()) ? _primaryBlue : const Color(0xFFF8FAFC),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: picked.contains(rawItem.toString()) ? _primaryBlue : const Color(0xFFCBD5E1),
                            ),
                          ),
                          child: Text(
                            rawItem.toString(),
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                              color: picked.contains(rawItem.toString()) ? Colors.white : _textPrimary,
                            ),
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
          ] else if (items.isNotEmpty && !hasInteractiveMatching && !isOrdering) ...[
            const SizedBox(height: 12),
            for (int iIdx = 0; iIdx < items.length; iIdx++) ...[
              Builder(
                builder: (_) {
                  final rawItem = items[iIdx];
                  dynamic itemId = iIdx + 1;
                  String qText = '';
                  String rawWordListStr = '';
                  String underlined = '';
                  if (rawItem is Map) {
                    itemId = rawItem['id'] ?? (iIdx + 1);
                    qText = (rawItem['statement'] ??
                            rawItem['text'] ??
                            rawItem['question'] ??
                            rawItem['description'] ??
                            rawItem['cues'] ??
                            '')
                        .toString()
                        .trim();
                    rawWordListStr = (rawItem['words'] ?? '').toString().trim();
                    underlined = (rawItem['underlined'] ?? '').toString().trim();
                  } else {
                    final s = rawItem.toString().trim();
                    final m = RegExp(r'^(\d+)\s*[.)]\s*(.+)$').firstMatch(s);
                    if (m != null) {
                      itemId = m.group(1)!;
                      qText = m.group(2)!.trim();
                    } else {
                      qText = s;
                    }
                  }

                  final itemKey = '${prefixKey}_item_$itemId';
                  final itemImageSrc = _extractItemImage(rawItem);
                  final isTf = _isTfType(type);
                  final isTick = _isTickType(type);
                  final optionsList = _extractItemOptions(rawItem, type);
                  final hasOptions = optionsList.isNotEmpty;
                  final displayCorrect = _extractItemAnswer(
                    ansRecord,
                    itemId,
                    isTf,
                    actType: type,
                    itemText: qText,
                  );

                  final userAnswer = (isTf || isTick || hasOptions)
                      ? (_choiceAnswers[itemKey] ?? '')
                      : _getController(itemKey).text.trim();
                  final isUserAnswered = userAnswer.isNotEmpty;
                  final isUserCorrect = _hasCompletedPractice &&
                      displayCorrect.isNotEmpty &&
                      _isAnswerMatch(
                        userAnswer: userAnswer,
                        correctAnswer: displayCorrect,
                        isTf: isTf,
                        hasOptions: hasOptions,
                        isTick: isTick,
                      );

                  final headingText = qText.isNotEmpty ? '$itemId. $qText' : '$itemId. Chọn đáp án đúng';
                  final formattedCorrectDisplay = isTick
                      ? (displayCorrect == 'UNCHECKED'
                          ? 'Không chọn'
                          : (displayCorrect == '✗' ? '✗ (Không nên)' : '✓ (Chọn)'))
                      : displayCorrect;
                  final formattedUserDisplay = isTick
                      ? (userAnswer == '✓'
                          ? '✓ (Đã chọn)'
                          : (userAnswer == '✗' ? '✗ (Không nên)' : 'Không chọn'))
                      : userAnswer;

                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppThemeColors.of(context).subCard,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppThemeColors.of(context).border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (itemImageSrc.isNotEmpty) ...[
                          _buildExerciseImageWidget(itemImageSrc, maxHeight: 160),
                          const SizedBox(height: 10),
                        ],
                        if (isTick && type != 'tick_cross') ...[
                          // Dạng đánh dấu tích ✓ trực tiếp lên câu
                          GestureDetector(
                            onTap: _hasCompletedPractice
                                ? null
                                : () {
                                    setState(() {
                                      if (_choiceAnswers[itemKey] == '✓') {
                                        _choiceAnswers.remove(itemKey);
                                      } else {
                                        _choiceAnswers[itemKey] = '✓';
                                      }
                                    });
                                  },
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                Container(
                                  width: 26,
                                  height: 26,
                                  decoration: BoxDecoration(
                                    color: _choiceAnswers[itemKey] == '✓' ? _primaryBlue : Colors.white,
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(
                                      color: _choiceAnswers[itemKey] == '✓'
                                          ? _primaryBlue
                                          : const Color(0xFFCBD5E1),
                                      width: 1.6,
                                    ),
                                  ),
                                  child: _choiceAnswers[itemKey] == '✓'
                                      ? const Icon(Icons.check_rounded, size: 18, color: Colors.white)
                                      : null,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    headingText,
                                    style: TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      color: AppThemeColors.of(context).textPrimary,
                                      height: 1.4,
                                    ),
                                  ),
                                ),
                                if (qText.isNotEmpty)
                                  GestureDetector(
                                    onTap: () => _toggleSpeak(itemKey, qText),
                                    child: Padding(
                                      padding: const EdgeInsets.only(left: 8),
                                      child: Icon(
                                        _playingKey == itemKey ? Icons.stop_circle_rounded : Icons.volume_up_rounded,
                                        size: 19,
                                        color: _primaryBlue,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ] else ...[
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Text(
                                  isWordOrdering && rawWordListStr.isNotEmpty
                                      ? '$itemId. Sắp xếp từ:'
                                      : headingText,
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppThemeColors.of(context).textPrimary,
                                    height: 1.4,
                                  ),
                                ),
                              ),
                              if (qText.isNotEmpty)
                                GestureDetector(
                                  onTap: () => _toggleSpeak(itemKey, qText),
                                  child: Padding(
                                    padding: const EdgeInsets.only(left: 8, top: 2),
                                    child: Icon(
                                      _playingKey == itemKey ? Icons.stop_circle_rounded : Icons.volume_up_rounded,
                                      size: 19,
                                      color: _primaryBlue,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          if (underlined.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              'Từ gạch chân: "$underlined"',
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _primaryBlue),
                            ),
                          ],
                          const SizedBox(height: 10),
                          if (type == 'tick_cross') ...[
                            Row(
                              children: [
                                for (final opt in [
                                  const MapEntry('✓', '✓ Nên làm'),
                                  const MapEntry('✗', '✗ Không nên'),
                                ])
                                  Expanded(
                                    child: GestureDetector(
                                      onTap: _hasCompletedPractice
                                          ? null
                                          : () => setState(() => _choiceAnswers[itemKey] = opt.key),
                                      child: Container(
                                        margin: EdgeInsets.only(right: opt.key == '✓' ? 8 : 0),
                                        padding: const EdgeInsets.symmetric(vertical: 10),
                                        decoration: BoxDecoration(
                                          color: _choiceAnswers[itemKey] == opt.key ? _primaryBlue : Colors.white,
                                          borderRadius: BorderRadius.circular(10),
                                          border: Border.all(
                                            color: _choiceAnswers[itemKey] == opt.key
                                                ? _primaryBlue
                                                : const Color(0xFFCBD5E1),
                                          ),
                                        ),
                                        child: Center(
                                          child: Text(
                                            opt.value,
                                            style: TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w800,
                                              color: _choiceAnswers[itemKey] == opt.key ? Colors.white : _textPrimary,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ] else if (isTf) ...[
                            Row(
                              children: [
                                for (final opt in ['True', 'False']) ...[
                                  Expanded(
                                    child: GestureDetector(
                                      onTap: _hasCompletedPractice
                                          ? null
                                          : () => setState(() => _choiceAnswers[itemKey] = opt),
                                      child: Container(
                                        margin: EdgeInsets.only(right: opt == 'True' ? 8 : 0),
                                        padding: const EdgeInsets.symmetric(vertical: 10),
                                        decoration: BoxDecoration(
                                          color: _choiceAnswers[itemKey] == opt ? _primaryBlue : Colors.white,
                                          borderRadius: BorderRadius.circular(10),
                                          border: Border.all(
                                            color: _choiceAnswers[itemKey] == opt
                                                ? _primaryBlue
                                                : const Color(0xFFCBD5E1),
                                          ),
                                        ),
                                        child: Center(
                                          child: Text(
                                            opt,
                                            style: TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w900,
                                              color: _choiceAnswers[itemKey] == opt ? Colors.white : _textPrimary,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                            if (type == 'true_false_correction' && _choiceAnswers[itemKey] == 'False') ...[
                              const SizedBox(height: 8),
                              TextField(
                                controller: _getController('${itemKey}_fix'),
                                enabled: !_hasCompletedPractice,
                                decoration: InputDecoration(
                                  filled: true,
                                  fillColor: Colors.white,
                                  hintText: 'Sửa lại câu sai thành đúng...',
                                  hintStyle: const TextStyle(fontSize: 12.5, color: _textSecondary),
                                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                                ),
                              ),
                            ],
                          ] else if (hasOptions) ...[
                            for (final entry in optionsList) ...[
                              GestureDetector(
                                onTap: _hasCompletedPractice
                                    ? null
                                    : () => setState(() => _choiceAnswers[itemKey] = entry.key),
                                child: Container(
                                  margin: const EdgeInsets.only(bottom: 6),
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                                  decoration: BoxDecoration(
                                    color: _choiceAnswers[itemKey] == entry.key
                                        ? _primaryBlue.withValues(alpha: 0.12)
                                        : Colors.white,
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(
                                      color: _choiceAnswers[itemKey] == entry.key
                                          ? _primaryBlue
                                          : const Color(0xFFCBD5E1),
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      if (entry.key != entry.value)
                                        Text(
                                          '${entry.key}. ',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w900,
                                            color: _primaryBlue,
                                            fontSize: 13,
                                          ),
                                        ),
                                      Expanded(
                                        child: Text(
                                          entry.value,
                                          style: TextStyle(
                                            fontSize: 13,
                                            fontWeight: _choiceAnswers[itemKey] == entry.key
                                                ? FontWeight.w800
                                                : FontWeight.w500,
                                            color: _textPrimary,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ] else if (isWordOrdering && rawWordListStr.isNotEmpty) ...[
                            Builder(
                              builder: (_) {
                                final tokens = rawWordListStr
                                    .split('/')
                                    .map((w) => w.trim())
                                    .where((w) => w.isNotEmpty)
                                    .toList();
                                final ctrl = _getController(itemKey);
                                return Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Wrap(
                                      spacing: 6,
                                      runSpacing: 6,
                                      children: [
                                        for (final tok in tokens)
                                          GestureDetector(
                                            onTap: _hasCompletedPractice
                                                ? null
                                                : () {
                                                    setState(() {
                                                      final cur = ctrl.text.trim();
                                                      ctrl.text = cur.isEmpty ? tok : '$cur $tok';
                                                    });
                                                  },
                                            child: Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                              decoration: BoxDecoration(
                                                color: const Color(0xFFEFF6FF),
                                                borderRadius: BorderRadius.circular(8),
                                                border: Border.all(color: const Color(0xFF93C5FD)),
                                              ),
                                              child: Text(
                                                tok,
                                                style: const TextStyle(
                                                  fontSize: 12.5,
                                                  fontWeight: FontWeight.w800,
                                                  color: _primaryBlue,
                                                ),
                                              ),
                                            ),
                                          ),
                                      ],
                                    ),
                                    const SizedBox(height: 8),
                                    TextField(
                                      controller: ctrl,
                                      enabled: !_hasCompletedPractice,
                                      decoration: InputDecoration(
                                        filled: true,
                                        fillColor: AppThemeColors.of(context).card,
                                        hintText: 'Chạm các từ trên để ghép hoặc tự gõ...',
                                        hintStyle: TextStyle(fontSize: 12.5, color: AppThemeColors.of(context).textSecondary),
                                        suffixIcon: !_hasCompletedPractice && ctrl.text.isNotEmpty
                                            ? IconButton(
                                                icon: const Icon(Icons.clear_rounded, size: 18),
                                                onPressed: () => setState(() => ctrl.clear()),
                                              )
                                            : null,
                                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                                      ),
                                    ),
                                  ],
                                );
                              },
                            ),
                          ] else ...[
                            TextField(
                              controller: _getController(itemKey),
                              enabled: !_hasCompletedPractice,
                              decoration: InputDecoration(
                                filled: true,
                                fillColor: AppThemeColors.of(context).card,
                                hintText: 'Nhập câu trả lời của em...',
                                hintStyle: TextStyle(fontSize: 12.5, color: AppThemeColors.of(context).textSecondary),
                                contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                              ),
                            ),
                          ],
                        ],
                        if (_hasCompletedPractice && displayCorrect.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          _buildAnswerFeedbackBox(
                            isUserCorrect: isUserCorrect,
                            isUserAnswered: isUserAnswered || isTick,
                            userAnswer: formattedUserDisplay,
                            displayCorrect: formattedCorrectDisplay,
                            translation: _extractItemTranslation(ansRecord, itemId),
                          ),
                        ],
                      ],
                    ),
                  );
                },
              ),
            ],
          ] else if (isPictureBlankActivity) ...[
            const SizedBox(height: 12),
            for (int pIdx = 0; pIdx < numberedPictures.length; pIdx++) ...[
              Builder(
                builder: (_) {
                  final rawPic = numberedPictures[pIdx];
                  final picId = rawPic is Map ? (rawPic['id'] ?? rawPic['number'] ?? (pIdx + 1)) : rawPic;
                  final picImage = _extractItemImage(rawPic);
                  final picKey = '${prefixKey}_item_$picId';
                  var displayCorrect = _extractItemAnswer(ansRecord, picId, false, actType: type);
                  if (displayCorrect.isEmpty) {
                    displayCorrect = _extractItemAnswer(ansRecord, pIdx + 1, false, actType: type);
                  }
                  final userAnswer = _getController(picKey).text.trim();
                  final isUserAnswered = userAnswer.isNotEmpty;
                  final isUserCorrect = _hasCompletedPractice &&
                      displayCorrect.isNotEmpty &&
                      _isAnswerMatch(
                        userAnswer: userAnswer,
                        correctAnswer: displayCorrect,
                        isTf: false,
                        hasOptions: false,
                      );

                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppThemeColors.of(context).subCard,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppThemeColors.of(context).border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hình $picId',
                          style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: _primaryBlue),
                        ),
                        if (picImage.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          _buildExerciseImageWidget(picImage, maxHeight: 150),
                        ],
                        const SizedBox(height: 8),
                        TextField(
                          controller: _getController(picKey),
                          enabled: !_hasCompletedPractice,
                          decoration: InputDecoration(
                            filled: true,
                            fillColor: Colors.white,
                            hintText: 'Nhập từ/đáp án cho hình $picId...',
                            hintStyle: const TextStyle(fontSize: 12.5, color: _textSecondary),
                            contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                        ),
                        if (_hasCompletedPractice && displayCorrect.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          _buildAnswerFeedbackBox(
                            isUserCorrect: isUserCorrect,
                            isUserAnswered: isUserAnswered,
                            userAnswer: userAnswer,
                            displayCorrect: displayCorrect,
                            translation: _extractItemTranslation(ansRecord, picId),
                          ),
                        ],
                      ],
                    ),
                  );
                },
              ),
            ],
          ] else if (lines.isEmpty &&
              words.isEmpty &&
              groups.isEmpty &&
              passageText.isEmpty &&
              sentences.isEmpty &&
              !hasInteractiveCategorize &&
              !hasInteractiveMatching &&
              !isOrdering &&
              !isTickTableMatrix &&
              !isPictureBlankActivity &&
              pairs.isEmpty) ...[
            const SizedBox(height: 10),
            TextField(
              controller: _getController('${prefixKey}_free'),
              enabled: !_hasCompletedPractice,
              maxLines: 2,
              decoration: InputDecoration(
                hintText: 'Ghi chú câu trả lời hoặc bài làm của em...',
                hintStyle: const TextStyle(fontSize: 12.5, color: _textSecondary),
                contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
          ],
          if (_hasCompletedPractice) ...[
            Builder(
              builder: (_) {
                final activityAns = _findAnswerFor(number);
                final rawAns = _cleanAnswerText((activityAns?['correctAnswer'] ?? '').toString());
                if (rawAns.isEmpty) return const SizedBox.shrink();
                if (hasAnyInlineBlanks) {
                  // Chỉ ẩn khung Đáp án tham khảo khi các ô phía trên thực sự đã trích xuất được đáp án
                  bool hasExtractedAny = false;
                  for (int iIdx = 0; iIdx < items.length; iIdx++) {
                    final rawItem = items[iIdx];
                    final idVal = rawItem is Map ? (rawItem['id'] ?? (iIdx + 1)) : (iIdx + 1);
                    final txtVal = rawItem is Map
                        ? (rawItem['statement'] ?? rawItem['text'] ?? rawItem['question'] ?? rawItem['description'] ?? rawItem['cues'] ?? '').toString()
                        : rawItem.toString();
                    if (_extractItemAnswer(activityAns, idVal, _isTfType(type), actType: type, itemText: txtVal).isNotEmpty) {
                      hasExtractedAny = true;
                      break;
                    }
                  }
                  if (!hasExtractedAny && isPictureBlankActivity) {
                    for (int pIdx = 0; pIdx < numberedPictures.length; pIdx++) {
                      final rawPic = numberedPictures[pIdx];
                      final picId = rawPic is Map ? (rawPic['id'] ?? rawPic['number'] ?? (pIdx + 1)) : rawPic;
                      if (_extractItemAnswer(activityAns, picId, false, actType: type).isNotEmpty ||
                          _extractItemAnswer(activityAns, pIdx + 1, false, actType: type).isNotEmpty) {
                        hasExtractedAny = true;
                        break;
                      }
                    }
                  }
                  if (hasExtractedAny || (!isPictureBlankActivity && items.isEmpty)) {
                    return const SizedBox.shrink();
                  }
                }

                final colors = AppThemeColors.of(context);
                return Container(
                  margin: const EdgeInsets.only(top: 12),
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: colors.isDark
                        ? const Color(0xFF064E3B).withValues(alpha: 0.35)
                        : const Color(0xFFF0FDF8),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: colors.isDark
                          ? const Color(0xFF10B981).withValues(alpha: 0.5)
                          : const Color(0xFFA7F3D0),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Đáp án tham khảo${number != null ? ' (Bài $number)' : ''}:',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w900,
                          color: colors.isDark ? const Color(0xFF34D399) : const Color(0xFF059669),
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        rawAns,
                        style: TextStyle(fontSize: 12.5, color: colors.textPrimary, height: 1.45),
                      ),
                    ],
                  ),
                );
              },
            ),
          ],
        ],
      ),
    );
  }
}