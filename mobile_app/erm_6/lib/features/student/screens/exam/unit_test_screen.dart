import 'dart:async';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../services/submission_service.dart';
import '../../services/test_service.dart';
import 'test_result_screen.dart';

class UnitTestScreen extends StatefulWidget {
  final String unitTitle;
  final String milestoneCode;

  const UnitTestScreen({
    super.key,
    required this.unitTitle,
    required this.milestoneCode,
  });

  @override
  State<UnitTestScreen> createState() => _UnitTestScreenState();
}

class _UnitTestScreenState extends State<UnitTestScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  bool _isLoading = true;
  bool _isSubmitting = false;
  String? _errorMessage;

  int? _examId;
  String _examTitle = '';
  int _initialSeconds = 2700;
  int _secondsLeft = 2700;
  Timer? _timer;

  List _questions = [];
  // Lưu optionId (int) cho câu có lựa chọn, hoặc String cho câu điền từ
  final Map<int, dynamic> _userAnswers = {};

  final AudioPlayer _audioPlayer = AudioPlayer();
  String? _playingAudioKey;
  Duration _audioPosition = Duration.zero;
  Duration _audioDuration = Duration.zero;
  StreamSubscription<void>? _audioCompleteSub;
  StreamSubscription<Duration>? _audioDurationSub;
  StreamSubscription<Duration>? _audioPositionSub;

  @override
  void initState() {
    super.initState();
    _initAudio();
    _generateExam();
  }

  void _initAudio() {
    _audioCompleteSub = _audioPlayer.onPlayerComplete.listen((_) {
      if (!mounted) return;
      setState(() {
        _playingAudioKey = null;
        _audioPosition = Duration.zero;
      });
    });
    _audioDurationSub = _audioPlayer.onDurationChanged.listen((d) {
      if (!mounted || _playingAudioKey == null) return;
      setState(() => _audioDuration = d);
    });
    _audioPositionSub = _audioPlayer.onPositionChanged.listen((p) {
      if (!mounted || _playingAudioKey == null) return;
      setState(() => _audioPosition = p);
    });
  }

  Future<void> _generateExam() async {
    final res = await StudentTestService.generateTest(widget.milestoneCode);
    if (!mounted) return;

    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
      final data = res['data'] as Map<String, dynamic>;
      final rawQs = data['questions'] is List ? data['questions'] as List : [];
      final parsedQs = rawQs.whereType().toList();
      final durationMin = (data['durationMinutes'] as num?)?.toInt() ?? 45;

      setState(() {
        _examId = (data['examId'] as num?)?.toInt();
        _examTitle = data['title']?.toString() ?? widget.unitTitle;
        _initialSeconds = durationMin * 60;
        _secondsLeft = _initialSeconds;
        _questions = parsedQs;
        _isLoading = false;
      });

      _timer = Timer.periodic(const Duration(seconds: 1), (t) {
        if (!mounted) {
          t.cancel();
          return;
        }
        if (_secondsLeft > 0) {
          setState(() => _secondsLeft--);
        } else {
          t.cancel();
          _submitTest();
        }
      });
    } else {
      setState(() {
        _errorMessage = res['message']?.toString() ?? 'Không thể tạo đề thi lúc này.';
        _isLoading = false;
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _audioCompleteSub?.cancel();
    _audioDurationSub?.cancel();
    _audioPositionSub?.cancel();
    _audioPlayer.dispose();
    super.dispose();
  }

  Future<void> _toggleAudio(String key, String url) async {
    if (_playingAudioKey == key) {
      await _audioPlayer.stop();
      if (!mounted) return;
      setState(() {
        _playingAudioKey = null;
        _audioPosition = Duration.zero;
      });
      return;
    }

    try {
      await _audioPlayer.stop();
      if (!mounted) return;
      setState(() {
        _playingAudioKey = key;
        _audioPosition = Duration.zero;
        _audioDuration = Duration.zero;
      });
      await _audioPlayer.play(UrlSource(url));
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _playingAudioKey = null;
        _audioPosition = Duration.zero;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Không thể phát file nghe. Vui lòng kiểm tra kết nối hoặc link audio.')),
      );
    }
  }

  String _formatAudioDuration(Duration d) {
    final m = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final s = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  Widget _buildAudioPlayer(String key, String url, {String label = 'Nghe audio'}) {
    final isPlaying = _playingAudioKey == key;
    final progress = (isPlaying && _audioDuration.inMilliseconds > 0)
        ? (_audioPosition.inMilliseconds / _audioDuration.inMilliseconds).clamp(0.0, 1.0)
        : 0.0;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: const Color(0xFFF0F7FF),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFBFDBFE)),
      ),
      child: Row(
        children: [
          InkWell(
            onTap: () => _toggleAudio(key, url),
            borderRadius: BorderRadius.circular(20),
            child: CircleAvatar(
              radius: 18,
              backgroundColor: _primaryBlue,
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
                  isPlaying ? 'Đang phát...' : label,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: _primaryBlue,
                  ),
                ),
                if (isPlaying && _audioDuration.inMilliseconds > 0) ...[
                  const SizedBox(height: 6),
                  LinearProgressIndicator(
                    value: progress,
                    minHeight: 4,
                    backgroundColor: const Color(0xFFDBEAFE),
                    valueColor: const AlwaysStoppedAnimation<Color>(_primaryBlue),
                  ),
                ],
              ],
            ),
          ),
          if (isPlaying && _audioDuration.inMilliseconds > 0) ...[
            const SizedBox(width: 8),
            Text(
              '${_formatAudioDuration(_audioPosition)} / ${_formatAudioDuration(_audioDuration)}',
              style: const TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
                color: _textSecondary,
              ),
            ),
          ],
        ],
      ),
    );
  }

  String _formatTime(int totalSeconds) {
    final m = (totalSeconds ~/ 60).toString().padLeft(2, '0');
    final s = (totalSeconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  /// Gom nhóm các câu hỏi con có cùng parentId liền kề nhau để hiển thị đề bài chung 1 lần
  List<Map<String, dynamic>> _buildGroupedEntries() {
    final List<Map<String, dynamic>> entries = [];
    for (final raw in _questions) {
      if (raw is! Map) continue;
      final q = Map<String, dynamic>.from(raw);
      final pId = (q['parentId'] as num?)?.toInt();

      if (pId != null &&
          entries.isNotEmpty &&
          entries.last['isGroup'] == true &&
          entries.last['parentId'] == pId) {
        (entries.last['questions'] as List<Map<String, dynamic>>).add(q);
      } else if (pId != null) {
        entries.add({
          'isGroup': true,
          'parentId': pId,
          'parentContent': q['parentContent']?.toString() ?? '',
          'parentMediaUrl': q['parentMediaUrl']?.toString(),
          'parentSampleAudioUrl': q['parentSampleAudioUrl']?.toString(),
          'questions': <Map<String, dynamic>>[q],
        });
      } else {
        entries.add({
          'isGroup': false,
          'question': q,
        });
      }
    }
    return entries;
  }

  Widget _buildSubQuestionBody(Map<String, dynamic> item) {
    final qId = (item['questionId'] as num).toInt();
    final orderNum = (item['orderNumber'] as num).toInt();
    final opts = item['options'] is List ? item['options'] as List : [];
    final audioUrl = item['sampleAudioUrl']?.toString().trim() ?? '';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Câu $orderNum. ${item['content'] ?? ''}',
          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: AppThemeColors.of(context).textPrimary),
        ),
        if (audioUrl.isNotEmpty) ...[
          const SizedBox(height: 10),
          _buildAudioPlayer('q_$qId', audioUrl, label: 'Nghe audio câu $orderNum'),
        ],
        const SizedBox(height: 12),
        if (opts.isNotEmpty) ...[
          for (final rawOpt in opts) ...[
            Builder(
              builder: (_) {
                final opt = rawOpt as Map<String, dynamic>;
                final optId = (opt['id'] as num).toInt();
                final isSelected = _userAnswers[qId] == optId;
                final colors = AppThemeColors.of(context);
                return GestureDetector(
                  onTap: () => setState(() => _userAnswers[qId] = optId),
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                    decoration: BoxDecoration(
                      color: isSelected
                          ? (colors.isDark
                              ? const Color(0xFF1E3A8A).withValues(alpha: 0.35)
                              : const Color(0xFFF0F7FF))
                          : colors.subCard,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: isSelected ? _primaryBlue : colors.border,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          isSelected
                              ? Icons.radio_button_checked_rounded
                              : Icons.radio_button_unchecked_rounded,
                          size: 18,
                          color: isSelected ? _primaryBlue : colors.textMuted,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            opt['optionText']?.toString() ?? '',
                            style: TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w600,
                              color: colors.textPrimary,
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
        ] else ...[
          TextField(
            onChanged: (val) => _userAnswers[qId] = val,
            decoration: InputDecoration(
              hintText: 'Nhập câu trả lời của em...',
              hintStyle: const TextStyle(fontSize: 13, color: _textSecondary),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            ),
          ),
        ],
      ],
    );
  }

  Future<void> _submitTest() async {
    if (_isSubmitting || _examId == null) return;
    _timer?.cancel();
    setState(() => _isSubmitting = true);

    final timeSpentSeconds = (_initialSeconds - _secondsLeft).clamp(0, _initialSeconds);
    final List<Map<String, dynamic>> answersPayload = [];
    for (final q in _questions) {
      final qId = (q['questionId'] as num).toInt();
      final val = _userAnswers[qId];
      if (val is int) {
        answersPayload.add({'questionId': qId, 'selectedOptionId': val});
      } else if (val is String && val.trim().isNotEmpty) {
        answersPayload.add({'questionId': qId, 'spokenText': val.trim()});
      } else {
        answersPayload.add({'questionId': qId});
      }
    }

    // 1. Gửi bài lên POST /api/submissions để chấm điểm, lưu lịch sử & tạo lộ trình AI
    final submitRes = await SubmissionService.submitExam(
      examId: _examId!,
      timeSpentSeconds: timeSpentSeconds,
      answers: answersPayload,
    );
    if (!mounted) return;

    if (submitRes['success'] == true && submitRes['data'] is Map<String, dynamic>) {
      final data = submitRes['data'] as Map<String, dynamic>;
      final details = data['details'] is List
          ? (data['details'] as List).whereType<Map<String, dynamic>>().toList()
          : <Map<String, dynamic>>[];
      final savedRoadmap = data['savedRoadmap'] is List
          ? (data['savedRoadmap'] as List).whereType<Map<String, dynamic>>().toList()
          : <Map<String, dynamic>>[];

      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder: (_) => TestResultScreen(
            unitTitle: data['title']?.toString() ?? _examTitle,
            correctCount: (data['totalCorrect'] as num?)?.toInt() ?? 0,
            totalQuestions: (data['totalQuestions'] as num?)?.toInt() ?? _questions.length,
            score: (data['score'] as num?)?.toDouble(),
            passingScore: (data['passingScore'] as num?)?.toDouble(),
            isPassed: data['isPassed'] as bool?,
            timeSpentSeconds: (data['timeSpentSeconds'] as num?)?.toInt() ?? timeSpentSeconds,
            reviewDetails: details,
            savedRoadmap: savedRoadmap,
          ),
        ),
      );
      return;
    }

    // 2. Fallback nếu backend submission/Ollama gặp sự cố: lấy đáp án để học sinh vẫn xem được kết quả
    final ansRes = await StudentTestService.getAnswerKey(_examId!);
    if (!mounted) return;

    final List<Map<String, dynamic>> answerItems = [];
    if (ansRes['success'] == true && ansRes['data'] is Map<String, dynamic>) {
      final raw = ansRes['data']['answers'];
      if (raw is List) {
        for (final item in raw) {
          if (item is Map<String, dynamic>) answerItems.add(item);
        }
      }
    }

    int correctCount = 0;
    final List<Map<String, dynamic>> reviewDetails = [];

    for (final q in _questions) {
      final qId = (q['questionId'] as num).toInt();
      final orderNum = (q['orderNumber'] as num).toInt();
      final userAns = _userAnswers[qId];
      final key = answerItems.firstWhere(
        (a) => (a['questionId'] as num?)?.toInt() == qId,
        orElse: () => <String, dynamic>{},
      );

      final correctOptId = (key['correctOptionId'] as num?)?.toInt();
      final correctOptText = key['correctOptionText']?.toString() ?? '';
      final explanation = key['explanation']?.toString() ?? '';

      String? selectedText;
      final opts = q['options'] is List ? q['options'] as List : [];
      if (userAns is int) {
        for (final rawOpt in opts) {
          if (rawOpt is Map<String, dynamic> && (rawOpt['id'] as num?)?.toInt() == userAns) {
            selectedText = rawOpt['optionText']?.toString();
            break;
          }
        }
      } else if (userAns is String && userAns.trim().isNotEmpty) {
        selectedText = userAns.trim();
      }

      bool isRight = false;
      if (correctOptId != null && userAns is int && userAns == correctOptId) {
        isRight = true;
        correctCount++;
      }

      reviewDetails.add({
        'orderNumber': orderNum,
        'content': q['content']?.toString() ?? '',
        'selectedOptionText': selectedText,
        'isCorrect': isRight,
        'correctOptionText': correctOptText,
        'explanation': explanation,
      });
    }

    Navigator.pushReplacement(
      context,
      MaterialPageRoute(
        builder: (_) => TestResultScreen(
          unitTitle: _examTitle,
          correctCount: correctCount,
          totalQuestions: _questions.length,
          timeSpentSeconds: timeSpentSeconds,
          reviewDetails: reviewDetails,
          warningMessage: submitRes['message']?.toString() ??
              'Chưa lưu được bài lên hệ thống, đang hiển thị kết quả tạm thời.',
        ),
      ),
    );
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
          icon: Icon(Icons.close_rounded, color: colors.textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Bài kiểm tra tổng hợp',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: colors.textPrimary),
        ),
        actions: [
          if (!_isLoading && _errorMessage == null)
            Container(
              margin: const EdgeInsets.only(right: 16, top: 10, bottom: 10),
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                color: const Color(0xFFFFE4E6),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Center(
                child: Text(
                  _formatTime(_secondsLeft),
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: Color(0xFFBE123C)),
                ),
              ),
            ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _errorMessage != null
          ? Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.lock_clock_rounded, size: 48, color: Color(0xFF64748B)),
              const SizedBox(height: 12),
              Text(
                _errorMessage!,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, color: colors.textPrimary),
              ),
            ],
          ),
        ),
      )
          : SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final entry in _buildGroupedEntries()) ...[
              if (entry['isGroup'] == true) ...[
                Container(
                  margin: const EdgeInsets.only(bottom: 16),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: colors.card,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: colors.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if ((entry['parentContent'] as String).isNotEmpty) ...[
                        Text(
                          entry['parentContent'] as String,
                          style: const TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w800,
                            color: _primaryBlue,
                          ),
                        ),
                        const SizedBox(height: 10),
                      ],
                      if ((entry['parentMediaUrl'] as String?)?.isNotEmpty == true) ...[
                        ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: Image.network(
                            entry['parentMediaUrl'] as String,
                            fit: BoxFit.contain,
                            errorBuilder: (_, _, _) => const SizedBox.shrink(),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      if ((entry['parentSampleAudioUrl'] as String?)?.trim().isNotEmpty == true) ...[
                        _buildAudioPlayer(
                          'parent_${entry['parentId']}',
                          (entry['parentSampleAudioUrl'] as String).trim(),
                          label: 'Nghe bài nghe',
                        ),
                        const SizedBox(height: 12),
                      ],
                      Divider(height: 20, color: colors.border),
                      for (final subQ in (entry['questions'] as List<Map<String, dynamic>>)) ...[
                        _buildSubQuestionBody(subQ),
                        const SizedBox(height: 12),
                      ],
                    ],
                  ),
                ),
              ] else ...[
                Container(
                  margin: const EdgeInsets.only(bottom: 16),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: colors.card,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: colors.border),
                  ),
                  child: _buildSubQuestionBody(entry['question'] as Map<String, dynamic>),
                ),
              ],
            ],
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: _isSubmitting ? null : _submitTest,
              style: ElevatedButton.styleFrom(
                backgroundColor: _primaryBlue,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              child: Text(
                _isSubmitting ? 'ĐANG CHẤM ĐIỂM...' : 'NỘP BÀI & XEM ĐÁP ÁN',
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
              ),
            ),
          ],
        ),
      ),
    );
  }
}