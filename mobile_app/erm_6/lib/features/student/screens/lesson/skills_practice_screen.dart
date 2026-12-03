import 'dart:convert';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:flutter_tts/flutter_tts.dart';
import '../../services/lesson_service.dart';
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

  final FlutterTts _tts = FlutterTts();
  final AudioPlayer _audioPlayer = AudioPlayer();

  int _selectedTab = 0;
  bool _isLoading = true;
  bool _isCheckingWriting = false;
  bool _isCompleting = false;
  String? _playingKey;
  bool _hasCompletedPractice = false;

  Map<String, dynamic> _lessonData = {};
  Map<String, dynamic> _contents = {};
  List _vocabList = [];
  List _grammarList = [];
  List _answerBook = [];

  final Map<String, TextEditingController> _textAnswers = {};
  final Map<String, String> _choiceAnswers = {};
  Map<String, dynamic>? _aiWritingResult;

  final TextEditingController _promptController = TextEditingController();
  final TextEditingController _writingController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _initAudio();
    _loadLessonDetail();
  }

  Future<void> _initAudio() async {
    await _tts.setLanguage('en-US');
    await _tts.setSpeechRate(0.45);
    await _tts.setVolume(1.0);

    _tts.setCompletionHandler(() {
      if (mounted) setState(() => _playingKey = null);
    });
    _audioPlayer.onPlayerComplete.listen((_) {
      if (mounted) setState(() => _playingKey = null);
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
    await _audioPlayer.stop();
    if (mounted) setState(() => _playingKey = key);
    await _tts.speak(clean);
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

  TextEditingController _getController(String key) {
    return _textAnswers.putIfAbsent(key, () => TextEditingController());
  }

  Map<String, dynamic>? _findAnswerFor(int? activityNumber, dynamic itemId) {
    if (_answerBook.isEmpty) return null;
    final qNum = int.tryParse(itemId?.toString() ?? '');

    for (final a in _answerBook) {
      final code = (a['exerciseCode'] ?? '').toString().toUpperCase();
      final aNum = int.tryParse((a['questionNumber'] ?? '').toString());
      final codeMatches = activityNumber == null ||
          code == 'EX_$activityNumber' ||
          code == 'EX$activityNumber' ||
          code.endsWith('_$activityNumber') ||
          code == '$activityNumber';

      if (codeMatches && (qNum == null || aNum == qNum)) {
        return a;
      }
    }
    return null;
  }

  String _normalizeTfLabel(String raw) {
    final u = raw.trim().toUpperCase();
    if (u == 'T' || u == 'TRUE') return 'True';
    if (u == 'F' || u == 'FALSE') return 'False';
    return raw;
  }

  Future<void> _submitWritingToAi() async {
    final text = _writingController.text.trim();
    if (text.length < 5) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng nhập đoạn văn tối thiểu 5 ký tự.')),
      );
      return;
    }

    setState(() => _isCheckingWriting = true);
    final res = await LessonService.checkWriting(
      lessonId: widget.lessonId,
      content: text,
      prompt: _promptController.text,
    );
    if (!mounted) return;

    setState(() {
      _isCheckingWriting = false;
      if (res['success'] == true && res['data'] is Map<String, dynamic>) {
        _aiWritingResult = res['data'] as Map<String, dynamic>;
        _hasCompletedPractice = true;
      }
    });

    if (res['success'] != true) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message']?.toString() ?? 'Không chấm được bài viết.')),
      );
    }
  }

  @override
  void dispose() {
    _tts.stop();
    _audioPlayer.dispose();
    _promptController.dispose();
    _writingController.dispose();
    for (final c in _textAnswers.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, color: _textPrimary, size: 20),
          onPressed: () {
            if (Navigator.of(context).canPop()) Navigator.of(context).pop();
          },
        ),
        title: Text(
          widget.unitTitle,
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: _textPrimary),
        ),
      ),
      body: Column(
        children: [
          Container(
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 14),
            child: Row(
              children: [
                for (int i = 0; i < 2; i++) ...[
                  Expanded(
                    child: GestureDetector(
                      onTap: () => setState(() => _selectedTab = i),
                      child: Container(
                        margin: EdgeInsets.only(right: i == 0 ? 8 : 0),
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        decoration: BoxDecoration(
                          color: _selectedTab == i ? _primaryBlue : const Color(0xFFF1F5F9),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Center(
                          child: Text(
                            i == 0 ? 'Học & Làm bài SGK' : 'Luyện Viết AI',
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                              color: _selectedTab == i ? Colors.white : _textSecondary,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator())
                : SingleChildScrollView(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_selectedTab == 0) _buildJsonLessonView() else _buildWritingAiView(),
                  if (_hasCompletedPractice) ...[
                    const SizedBox(height: 18),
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
          ),
        ],
      ),
    );
  }

  Widget _buildJsonLessonView() {
    final subtitle = _contents['subtitle']?.toString().trim() ?? '';
    final pages = _contents['pages'] is List ? (_contents['pages'] as List).join(', ') : '';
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
        if (subtitle.isNotEmpty || pages.isNotEmpty) ...[
          Container(
            margin: const EdgeInsets.only(bottom: 16),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: const Color(0xFFEFF6FF),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFBFDBFE)),
            ),
            child: Row(
              children: [
                const Icon(Icons.auto_stories_rounded, color: _primaryBlue, size: 22),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    subtitle.isNotEmpty ? subtitle : (_lessonData['title']?.toString() ?? ''),
                    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: _primaryBlue),
                  ),
                ),
                if (pages.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      'Trang $pages',
                      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: _primaryBlue),
                    ),
                  ),
              ],
            ),
          ),
        ],

        for (int idx = 0; idx < rootActivities.length; idx++) ...[
          if (rootActivities[idx] is Map)
            _buildActivityCard(Map<String, dynamic>.from(rootActivities[idx] as Map), 'root_$idx'),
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

  Widget _buildSectionBlock(Map<String, dynamic> section, int sIdx) {
    final name = section['name']?.toString().trim() ?? '';
    final topic = section['topic']?.toString().trim() ?? '';
    final passages = section['passages'] is List ? section['passages'] as List : [];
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

        for (int pIdx = 0; pIdx < passages.length; pIdx++) ...[
          Builder(
            builder: (_) {
              final p = passages[pIdx];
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
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Bài đọc (Reading Passage)',
                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: _primaryBlue),
                        ),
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
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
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

        if (email != null) ...[
          Builder(
            builder: (_) {
              final body = email['body']?.toString() ?? '';
              final eKey = 'sec_${sIdx}_email';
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
                      children: [
                        Expanded(
                          child: Text(
                            'To: ${email['to'] ?? ''}\nSubject: ${email['subject'] ?? ''}',
                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _textSecondary),
                          ),
                        ),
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
            },
          ),
        ],

        for (int aIdx = 0; aIdx < activities.length; aIdx++) ...[
          if (activities[aIdx] is Map)
            _buildActivityCard(Map<String, dynamic>.from(activities[aIdx] as Map), 'sec_${sIdx}_act_$aIdx'),
        ],
      ],
    );
  }

  Widget _buildActivityCard(Map<String, dynamic> act, String prefixKey) {
    final number = int.tryParse((act['number'] ?? '').toString());
    final type = (act['type'] ?? '').toString();
    final instruction = (act['instruction'] ?? '').toString().trim();
    final lines = act['lines'] is List ? act['lines'] as List : [];
    final items = act['items'] is List ? act['items'] as List : [];
    final wordBox = act['word_box'] is List ? act['word_box'] as List : [];
    final words = act['words'] is List ? act['words'] as List : [];

    final fullDialogueText = lines
        .whereType()
        .map((l) => l['text']?.toString() ?? '')
        .where((t) => t.isNotEmpty)
        .join(' ');

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: _hasCompletedPractice ? const Color(0xFF6EE7B7) : const Color(0xFFE2E8F0),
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
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: _textPrimary, height: 1.4),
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

          if (lines.isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFE2E8F0)),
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

                        if (stage.isNotEmpty) {
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Text(
                              stage,
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontStyle: FontStyle.italic,
                                color: _textSecondary,
                              ),
                            ),
                          );
                        }

                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              GestureDetector(
                                onTap: () => _toggleSpeak(lineKey, text),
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
                                    style: const TextStyle(fontSize: 13.5, color: _textPrimary, height: 1.45),
                                    children: [
                                      if (speaker.isNotEmpty)
                                        TextSpan(
                                          text: '$speaker: ',
                                          style: const TextStyle(fontWeight: FontWeight.w900, color: _primaryBlue),
                                        ),
                                      TextSpan(text: text),
                                    ],
                                  ),
                                ),
                              ),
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

          if (wordBox.isNotEmpty) ...[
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
          if (words.isNotEmpty) ...[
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

          if (items.isNotEmpty) ...[
            const SizedBox(height: 12),
            for (int iIdx = 0; iIdx < items.length; iIdx++) ...[
              Builder(
                builder: (_) {
                  final item = items[iIdx];
                  if (item is! Map) return const SizedBox.shrink();
                  final itemId = item['id'] ?? (iIdx + 1);
                  final itemKey = '${prefixKey}_item_$itemId';
                  final qText = (item['statement'] ?? item['text'] ?? item['question'] ?? '').toString().trim();
                  final optionsMap = item['options'] is Map ? item['options'] as Map : null;

                  final ansRecord = _findAnswerFor(number, itemId);
                  final rawCorrect = (ansRecord?['correctAnswer'] ?? '').toString().trim();
                  final explanation = (ansRecord?['explanation'] ?? '').toString().trim();

                  final isTf = type == 'true_false' ||
                      rawCorrect.toUpperCase() == 'T' ||
                      rawCorrect.toUpperCase() == 'F' ||
                      rawCorrect.toUpperCase() == 'TRUE' ||
                      rawCorrect.toUpperCase() == 'FALSE';

                  final displayCorrect = isTf ? _normalizeTfLabel(rawCorrect) : rawCorrect;

                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text(
                                '$itemId. $qText',
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                  color: _textPrimary,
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
                        const SizedBox(height: 10),
                        if (isTf) ...[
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
                        ] else if (optionsMap != null && optionsMap.isNotEmpty) ...[
                          for (final entry in optionsMap.entries) ...[
                            GestureDetector(
                              onTap: _hasCompletedPractice
                                  ? null
                                  : () => setState(() => _choiceAnswers[itemKey] = entry.key.toString()),
                              child: Container(
                                margin: const EdgeInsets.only(bottom: 6),
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                                decoration: BoxDecoration(
                                  color: _choiceAnswers[itemKey] == entry.key.toString()
                                      ? _primaryBlue.withValues(alpha: 0.12)
                                      : Colors.white,
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(
                                    color: _choiceAnswers[itemKey] == entry.key.toString()
                                        ? _primaryBlue
                                        : const Color(0xFFCBD5E1),
                                  ),
                                ),
                                child: Row(
                                  children: [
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
                                        entry.value.toString(),
                                        style: const TextStyle(fontSize: 13, color: _textPrimary),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ] else ...[
                          TextField(
                            controller: _getController(itemKey),
                            enabled: !_hasCompletedPractice,
                            decoration: InputDecoration(
                              filled: true,
                              fillColor: Colors.white,
                              hintText: 'Nhập câu trả lời của em...',
                              hintStyle: const TextStyle(fontSize: 12.5, color: _textSecondary),
                              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                          ),
                        ],
                        if (_hasCompletedPractice && displayCorrect.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF0FDF8),
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: const Color(0xFFA7F3D0)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Đáp án chuẩn: $displayCorrect',
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF059669),
                                  ),
                                ),
                                if (explanation.isNotEmpty) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    explanation,
                                    style: const TextStyle(fontSize: 12, color: _textSecondary, height: 1.4),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  );
                },
              ),
            ],
          ] else if (lines.isEmpty && words.isEmpty) ...[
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
        ],
      ),
    );
  }

  Widget _buildWritingAiView() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Chấm bài viết tiếng Anh bằng Qwen AI',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: _textPrimary),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _promptController,
            decoration: InputDecoration(
              labelText: 'Đề bài (tùy chọn)',
              hintText: 'VD: Write a short paragraph about your school.',
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _writingController,
            maxLines: 5,
            decoration: InputDecoration(
              hintText: 'Nhập đoạn văn tiếng Anh của em vào đây...',
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
            ),
          ),
          const SizedBox(height: 14),
          ElevatedButton.icon(
            onPressed: _isCheckingWriting ? null : _submitWritingToAi,
            icon: _isCheckingWriting
                ? const SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
            )
                : const Icon(Icons.auto_awesome_rounded),
            label: Text(
              _isCheckingWriting ? 'AI đang chấm bài...' : 'Gửi AI chấm & sửa lỗi',
              style: const TextStyle(fontWeight: FontWeight.w900),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: _primaryBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
          ),
          if (_aiWritingResult != null) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFFF0FDF8),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFF6EE7B7)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (_aiWritingResult!['score'] != null)
                    Text(
                      'Điểm đánh giá: ${_aiWritingResult!['score']} / 10',
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Color(0xFF047857)),
                    ),
                  if (_aiWritingResult!['feedback'] != null) ...[
                    const SizedBox(height: 6),
                    Text(
                      _aiWritingResult!['feedback'].toString(),
                      style: const TextStyle(fontSize: 13, color: _textPrimary, height: 1.45),
                    ),
                  ],
                  if (_aiWritingResult!['correctedText'] != null) ...[
                    const SizedBox(height: 10),
                    const Text(
                      'Bản sửa gợi ý:',
                      style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: _primaryBlue),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      _aiWritingResult!['correctedText'].toString(),
                      style: const TextStyle(fontSize: 13, fontStyle: FontStyle.italic, color: _textPrimary),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}