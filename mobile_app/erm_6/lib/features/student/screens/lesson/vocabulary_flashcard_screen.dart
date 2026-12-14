import 'dart:io';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/utils/tts_helper.dart';
import '../../services/lesson_service.dart';
import '../../services/speech_ai_service.dart';
import '../../widgets/flashcard_item_widget.dart';

class VocabularyFlashcardScreen extends StatefulWidget {
  final int lessonId;
  final String unitTitle;

  const VocabularyFlashcardScreen({
    super.key,
    required this.lessonId,
    required this.unitTitle,
  });

  @override
  State<VocabularyFlashcardScreen> createState() => _VocabularyFlashcardScreenState();
}

class _VocabularyFlashcardScreenState extends State<VocabularyFlashcardScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  final TtsHelper _tts = TtsHelper();
  final AudioRecorder _audioRecorder = AudioRecorder();
  final AudioPlayer _audioPlayer = AudioPlayer();
  final ScrollController _scrollController = ScrollController();

  bool _isLoading = true;
  bool _isCompleting = false;
  bool _isRecording = false;
  bool _isEvaluating = false;
  bool _isPlayingSelf = false;

  List _vocabList = [];
  int _currentIndex = 0;
  bool _isFlipped = false;

  final Map<int, String> _recordedPaths = {};
  final Map<int, int> _wordScores = {};
  final Map<int, Map<String, dynamic>> _speechDetails = {};
  final Map<int, String> _speechErrors = {};

  @override
  void initState() {
    super.initState();
    _initAudio();
    _loadVocab();
  }

  Future<void> _initAudio() async {
    await _tts.ensureInitialized();

    await _audioPlayer.setReleaseMode(ReleaseMode.stop);
    await _audioPlayer.setVolume(1.0);
    _audioPlayer.onPlayerComplete.listen((_) {
      if (mounted) {
        setState(() => _isPlayingSelf = false);
      }
    });
  }

  Future<void> _speakSample(String text) async {
    final clean = text.trim();
    if (clean.isEmpty) return;
    await _stopPlayingSelf();
    await _tts.stop();
    await _tts.speak(clean);
  }

  Future<void> _stopPlayingSelf() async {
    if (_isPlayingSelf) {
      await _audioPlayer.stop();
      if (mounted) setState(() => _isPlayingSelf = false);
    }
  }

  @override
  void dispose() {
    _tts.stop();
    _audioPlayer.dispose();
    _audioRecorder.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadVocab() async {
    final res = await LessonService.getLessonDetail(widget.lessonId);
    if (!mounted) return;
    final List parsed = [];
    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
    final rawVocab = res['data']['vocab'];
    if (rawVocab is List) {
    for (final v in rawVocab) {
    if (v is Map<String, dynamic>) parsed.add(v);
    }
    }
    }
    setState(() {
    _vocabList = parsed;
    _isLoading = false;
    });
  }

  Future<void> _startHoldRecord() async {
    if (_isRecording) return;
    await _tts.stop();
    await _stopPlayingSelf();

    final hasPermission = await _audioRecorder.hasPermission();
    if (!hasPermission) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng cấp quyền Micro để ghi âm luyện đọc.')),
      );
      return;
    }

    final dir = await getTemporaryDirectory();
    final filePath =
        '${dir.path}/vocab_${widget.lessonId}_${_currentIndex}_${DateTime.now().millisecondsSinceEpoch}.m4a';

    await _audioRecorder.start(
      const RecordConfig(
        encoder: AudioEncoder.aacLc,
        sampleRate: 44100,
        bitRate: 128000,
      ),
      path: filePath,
    );

    if (!mounted) return;
    setState(() => _isRecording = true);
  }

  Future<void> _stopHoldRecord() async {
    if (!_isRecording) return;

    final path = await _audioRecorder.stop();
    if (!mounted) return;

    if (path != null && path.isNotEmpty && File(path).existsSync()) {
      final fileSize = File(path).lengthSync();
      if (fileSize < 500) {
        setState(() => _isRecording = false);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Giữ nút Micro lâu hơn một chút để thu đủ giọng đọc nhé!')),
        );
        return;
      }

      final evalIndex = _currentIndex;
      final currentVocab = evalIndex < _vocabList.length ? _vocabList[evalIndex] : null;
      final vocabId = currentVocab is Map<String, dynamic>
          ? (currentVocab['id'] as num?)?.toInt()
          : null;

      setState(() {
        _isRecording = false;
        _recordedPaths[evalIndex] = path;
        _speechErrors.remove(evalIndex);
        if (vocabId != null && vocabId > 0) {
          _isEvaluating = true;
        }
      });

      if (vocabId != null && vocabId > 0) {
        final aiRes = await SpeechAiService.evaluatePronunciation(
          vocabId: vocabId,
          audioFilePath: path,
        );
        if (!mounted) return;

        if (aiRes['success'] == true && aiRes['data'] is Map<String, dynamic>) {
          final data = aiRes['data'] as Map<String, dynamic>;
          final score = (data['overall_score'] as num?)?.round() ?? 0;
          setState(() {
            _isEvaluating = false;
            _wordScores[evalIndex] = score;
            _speechDetails[evalIndex] = data;
            _speechErrors.remove(evalIndex);
          });
        } else {
          setState(() {
            _isEvaluating = false;
            _speechErrors[evalIndex] =
                aiRes['message']?.toString() ?? 'Chưa kết nối được dịch vụ AI chấm phát âm.';
          });
        }
      }

      if (_vocabList.isNotEmpty) {
        final practicedCount = _recordedPaths.length;
        final progress = ((practicedCount / _vocabList.length) * 90).round();
        LessonService.updateProgress(widget.lessonId, progress);
      }
    } else {
      setState(() => _isRecording = false);
    }
  }

  Future<void> _togglePlaySelfAudio() async {
    final path = _recordedPaths[_currentIndex];
    if (path == null || !File(path).existsSync()) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Không tìm thấy file ghi âm, vui lòng ghi lại.')),
      );
      return;
    }

    await _tts.stop();
    if (_isPlayingSelf) {
      await _stopPlayingSelf();
    } else {
      setState(() => _isPlayingSelf = true);
      await _audioPlayer.setVolume(1.0);
      await _audioPlayer.play(DeviceFileSource(path));
    }
  }

  Future<void> _deleteCurrentRecording() async {
    await _stopPlayingSelf();
    final path = _recordedPaths[_currentIndex];
    if (path != null) {
      final file = File(path);
      if (file.existsSync()) {
        await file.delete();
      }
    }
    if (!mounted) return;
    setState(() {
      _recordedPaths.remove(_currentIndex);
      _wordScores.remove(_currentIndex);
      _speechDetails.remove(_currentIndex);
      _speechErrors.remove(_currentIndex);
    });
  }

  Future<void> _selectCard(int newIndex, {bool scrollToTop = false}) async {
    if (newIndex < 0 || newIndex >= _vocabList.length) return;
    await _tts.stop();
    await _stopPlayingSelf();
    if (!mounted) return;
    setState(() {
      _currentIndex = newIndex;
      _isFlipped = false;
      _isRecording = false;
    });

    if (scrollToTop && _scrollController.hasClients) {
      _scrollController.animateTo(
        0,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOut,
      );
    }
  }

  Future<void> _completeLesson() async {
    if (_isCompleting) return;
    setState(() => _isCompleting = true);

    await _tts.stop();
    await _stopPlayingSelf();
    await LessonService.updateProgress(widget.lessonId, 100);
    if (!mounted) return;

    if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    }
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
            if (Navigator.of(context).canPop()) {
              Navigator.of(context).pop();
            }
          },
        ),
        title: Text(
          'Từ vựng & Luyện phát âm',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: colors.textPrimary),
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _vocabList.isEmpty
          ? Center(
        child: Text('Bài học này chưa có thẻ từ vựng.', style: TextStyle(color: colors.textSecondary)),
      )
          : SingleChildScrollView(
        controller: _scrollController,
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Tiêu đề & tiến độ số từ đã đọc
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    widget.unitTitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: _primaryBlue),
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: colors.isDark
                        ? const Color(0xFF1E3A8A).withValues(alpha: 0.35)
                        : const Color(0xFFEFF6FF),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    'Đã đọc ${_wordScores.length} / ${_vocabList.length} từ',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: colors.isDark ? const Color(0xFF60A5FA) : _primaryBlue,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),

            // Thẻ học từ hiện tại + Ghi âm / Nghe lại / Ghi lại
            Builder(
              builder: (_) {
                final current = _vocabList[_currentIndex];
                final word = current['word']?.toString() ?? '';
                final example = current['exampleSentence']?.toString() ?? word;
                final recordedPath = _recordedPaths[_currentIndex];
                final aiScore = _wordScores[_currentIndex];
                final speechDetail = _speechDetails[_currentIndex];
                final speechError = _speechErrors[_currentIndex];
                final hasRecorded = recordedPath != null;

                return Column(
                  children: [
                    FlashcardItemWidget(
                      word: word,
                      ipa: current['phonetic']?.toString() ?? '',
                      type: current['partOfSpeech']?.toString() ?? '',
                      meaning: current['meaning']?.toString() ?? '',
                      example: example,
                      isFlipped: _isFlipped,
                      onFlip: () => setState(() => _isFlipped = !_isFlipped),
                      onPlayAudio: () => _speakSample(_isFlipped ? example : word),
                    ),
                    const SizedBox(height: 20),

                    if (!hasRecorded) ...[
                      GestureDetector(
                        onTapDown: (_) => _startHoldRecord(),
                        onTapUp: (_) => _stopHoldRecord(),
                        onTapCancel: () => _stopHoldRecord(),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 140),
                          width: _isRecording ? 74 : 66,
                          height: _isRecording ? 74 : 66,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: _isRecording ? const Color(0xFFDC2626) : _primaryBlue,
                            boxShadow: [
                              BoxShadow(
                                color: (_isRecording ? const Color(0xFFDC2626) : _primaryBlue)
                                    .withValues(alpha: _isRecording ? 0.38 : 0.25),
                                blurRadius: _isRecording ? 20 : 12,
                                spreadRadius: _isRecording ? 4 : 0,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Icon(
                            _isRecording ? Icons.graphic_eq_rounded : Icons.mic_rounded,
                            color: Colors.white,
                            size: 30,
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _isRecording
                            ? 'Đang thu âm... Thả tay ra để dừng'
                            : 'Ấn giữ nút micro để đọc từ này',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                          color: _isRecording ? const Color(0xFFDC2626) : _textSecondary,
                        ),
                      ),
                    ] else ...[
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: const Color(0xFFA7F3D0)),
                        ),
                        child: Column(
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text(
                                  'Bản ghi âm của bạn',
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: _textPrimary,
                                  ),
                                ),
                                if (_isEvaluating)
                                  const Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      SizedBox(
                                        width: 14,
                                        height: 14,
                                        child: CircularProgressIndicator(strokeWidth: 2),
                                      ),
                                      SizedBox(width: 6),
                                      Text(
                                        'AI đang chấm...',
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w700,
                                          color: _primaryBlue,
                                        ),
                                      ),
                                    ],
                                  )
                                else if (aiScore != null)
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                    decoration: BoxDecoration(
                                      color: aiScore >= 80
                                          ? const Color(0xFF059669)
                                          : const Color(0xFFD97706),
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      'AI chấm: $aiScore%',
                                      style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w900,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                            if (speechDetail != null) ...[
                              const SizedBox(height: 10),
                              if ((speechDetail['transcript']?.toString() ?? '').isNotEmpty)
                                Align(
                                  alignment: Alignment.centerLeft,
                                  child: Text(
                                    'AI nghe được: "${speechDetail['transcript']}"',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: _textSecondary,
                                    ),
                                  ),
                                ),
                              if (speechDetail['word_details'] is List &&
                                  (speechDetail['word_details'] as List).isNotEmpty) ...[
                                const SizedBox(height: 8),
                                Align(
                                  alignment: Alignment.centerLeft,
                                  child: Wrap(
                                    spacing: 6,
                                    runSpacing: 6,
                                    children: [
                                      for (final rawWord in (speechDetail['word_details'] as List))
                                        if (rawWord is Map<String, dynamic>)
                                          Builder(
                                            builder: (_) {
                                              final status = rawWord['status']?.toString() ?? '';
                                              final isOk = status == 'CORRECT';
                                              final isMissing = status == 'MISSING';
                                              final bg = isOk
                                                  ? const Color(0xFFDCFCE7)
                                                  : isMissing
                                                      ? const Color(0xFFFEE2E2)
                                                      : const Color(0xFFFEF3C7);
                                              final fg = isOk
                                                  ? const Color(0xFF15803D)
                                                  : isMissing
                                                      ? const Color(0xFFB91C1C)
                                                      : const Color(0xFFB45309);
                                              return Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                                decoration: BoxDecoration(
                                                  color: bg,
                                                  borderRadius: BorderRadius.circular(8),
                                                ),
                                                child: Text(
                                                  rawWord['expected_word']?.toString() ?? '',
                                                  style: TextStyle(
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w800,
                                                    color: fg,
                                                  ),
                                                ),
                                              );
                                            },
                                          ),
                                    ],
                                  ),
                                ),
                              ],
                              if (speechDetail['ai_coach'] is Map<String, dynamic>) ...[
                                const SizedBox(height: 8),
                                Container(
                                  width: double.infinity,
                                  padding: const EdgeInsets.all(10),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFF8FAFC),
                                    borderRadius: BorderRadius.circular(12),
                                    border: Border.all(color: const Color(0xFFE2E8F0)),
                                  ),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      if ((speechDetail['ai_coach']['feedback']?.toString() ?? '').isNotEmpty)
                                        Text(
                                          speechDetail['ai_coach']['feedback'].toString(),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                            color: _textPrimary,
                                            height: 1.4,
                                          ),
                                        ),
                                      if (speechDetail['ai_coach']['tips'] is List)
                                        for (final tip in (speechDetail['ai_coach']['tips'] as List))
                                          Padding(
                                            padding: const EdgeInsets.only(top: 4),
                                            child: Text(
                                              '• $tip',
                                              style: const TextStyle(
                                                fontSize: 11.5,
                                                color: _textSecondary,
                                                height: 1.35,
                                              ),
                                            ),
                                          ),
                                    ],
                                  ),
                                ),
                              ],
                            ] else if (speechError != null && !_isEvaluating) ...[
                              const SizedBox(height: 8),
                              Align(
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  speechError,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: Color(0xFFB45309),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ],
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Expanded(
                                  child: ElevatedButton.icon(
                                    onPressed: _togglePlaySelfAudio,
                                    icon: Icon(
                                      _isPlayingSelf ? Icons.stop_rounded : Icons.play_arrow_rounded,
                                      size: 20,
                                    ),
                                    label: Text(
                                      _isPlayingSelf ? 'Dừng nghe' : 'Nghe lại giọng đọc',
                                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                                    ),
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: _primaryBlue,
                                      foregroundColor: Colors.white,
                                      padding: const EdgeInsets.symmetric(vertical: 11),
                                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                      elevation: 0,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                OutlinedButton.icon(
                                  onPressed: _deleteCurrentRecording,
                                  icon: const Icon(Icons.delete_outline_rounded, size: 19),
                                  label: const Text(
                                    'Ghi lại',
                                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                                  ),
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: const Color(0xFFDC2626),
                                    side: const BorderSide(color: Color(0xFFFCA5A5)),
                                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                );
              },
            ),

            const SizedBox(height: 20),

            // Nút chuyển thẻ trước / thẻ tiếp
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _currentIndex > 0 ? () => _selectCard(_currentIndex - 1) : null,
                    icon: const Icon(Icons.arrow_back_rounded, size: 18),
                    label: const Text('Thẻ trước'),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: _currentIndex < _vocabList.length - 1
                        ? () => _selectCard(_currentIndex + 1)
                        : null,
                    icon: const Icon(Icons.arrow_forward_rounded, size: 18),
                    label: const Text('Thẻ tiếp'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _primaryBlue,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      elevation: 0,
                    ),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 16),

            // Nút hoàn thành bài từ vựng
            ElevatedButton.icon(
              onPressed: _isCompleting ? null : _completeLesson,
              icon: _isCompleting
                  ? const SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
              )
                  : const Icon(Icons.check_circle_rounded),
              label: Text(
                _isCompleting ? 'Đang lưu tiến độ...' : 'Hoàn thành bài từ vựng',
                style: const TextStyle(fontWeight: FontWeight.w900),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF059669),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
            ),

            const SizedBox(height: 24),

            // Danh sách đầy đủ các từ vựng ở bên dưới để chọn xem & theo dõi % từng từ
            Text(
              'Chọn từ vựng để luyện đọc',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: colors.textPrimary),
            ),
            const SizedBox(height: 10),

            for (int i = 0; i < _vocabList.length; i++) ...[
              Builder(
                builder: (_) {
                  final item = _vocabList[i];
                  final word = item['word']?.toString() ?? '';
                  final phonetic = item['phonetic']?.toString() ?? '';
                  final meaning = item['meaning']?.toString() ?? '';
                  final isSelected = i == _currentIndex;
                  final score = _wordScores[i];
                  final isDone = score != null;

                  return GestureDetector(
                    onTap: () => _selectCard(i, scrollToTop: true),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 160),
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      decoration: BoxDecoration(
                        color: isSelected
                            ? (colors.isDark
                                ? const Color(0xFF1E3A8A).withValues(alpha: 0.35)
                                : const Color(0xFFEFF6FF))
                            : (isDone
                                ? (colors.isDark
                                    ? const Color(0xFF064E3B).withValues(alpha: 0.35)
                                    : const Color(0xFFF0FDF8))
                                : colors.card),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: isSelected
                              ? _primaryBlue
                              : (isDone
                                  ? (colors.isDark
                                      ? const Color(0xFF10B981).withValues(alpha: 0.5)
                                      : const Color(0xFF6EE7B7))
                                  : colors.border),
                          width: isSelected ? 1.6 : 1.0,
                        ),
                      ),
                      child: Row(
                        children: [
                          IconButton(
                            constraints: const BoxConstraints(),
                            padding: const EdgeInsets.only(right: 10),
                            icon: Icon(
                              Icons.volume_up_rounded,
                              size: 22,
                              color: isSelected ? _primaryBlue : colors.textSecondary,
                            ),
                            onPressed: () {
                              _selectCard(i);
                              _speakSample(word);
                            },
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 2,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Text(
                                      word,
                                      style: TextStyle(
                                        fontSize: 14.5,
                                        fontWeight: FontWeight.w900,
                                        color: isSelected
                                            ? (colors.isDark ? const Color(0xFF60A5FA) : _primaryBlue)
                                            : colors.textPrimary,
                                      ),
                                    ),
                                    if (phonetic.isNotEmpty)
                                      Text(
                                        phonetic,
                                        style: TextStyle(
                                          fontSize: 12,
                                          color: colors.textSecondary,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ],
                                ),
                                if (meaning.isNotEmpty) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    meaning,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      color: colors.textSecondary,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          if (isDone)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(
                                color: score >= 80
                                    ? const Color(0xFF059669)
                                    : const Color(0xFFD97706),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Text(
                                '$score%',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w900,
                                  color: Colors.white,
                                ),
                              ),
                            )
                          else
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                              decoration: BoxDecoration(
                                color: colors.subCard,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Text(
                                'Chưa đọc',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: colors.textSecondary,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}