import 'dart:async';
import 'package:flutter/material.dart';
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

  @override
  void initState() {
    super.initState();
    _generateExam();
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
    super.dispose();
  }

  String _formatTime(int totalSeconds) {
    final m = (totalSeconds ~/ 60).toString().padLeft(2, '0');
    final s = (totalSeconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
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
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.close_rounded, color: _textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: const Text(
          'Bài kiểm tra tổng hợp',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: _textPrimary),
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
                style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, color: _textPrimary),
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
            for (final item in _questions) ...[
              Builder(
                builder: (_) {
                  final qId = (item['questionId'] as num).toInt();
                  final orderNum = (item['orderNumber'] as num).toInt();
                  final opts = item['options'] is List ? item['options'] as List : [];

                  return Container(
                    margin: const EdgeInsets.only(bottom: 16),
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Câu $orderNum. ${item['content']}',
                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: _textPrimary),
                        ),
                        const SizedBox(height: 12),
                        if (opts.isNotEmpty) ...[
                          for (final rawOpt in opts) ...[
                            Builder(
                              builder: (_) {
                                final opt = rawOpt as Map<String, dynamic>;
                                final optId = (opt['id'] as num).toInt();
                                final isSelected = _userAnswers[qId] == optId;
                                return GestureDetector(
                                  onTap: () => setState(() => _userAnswers[qId] = optId),
                                  child: Container(
                                    margin: const EdgeInsets.only(bottom: 8),
                                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                                    decoration: BoxDecoration(
                                      color: isSelected ? const Color(0xFFF0F7FF) : const Color(0xFFF8FAFC),
                                      borderRadius: BorderRadius.circular(12),
                                      border: Border.all(
                                        color: isSelected ? _primaryBlue : const Color(0xFFE2E8F0),
                                      ),
                                    ),
                                    child: Row(
                                      children: [
                                        Icon(
                                          isSelected
                                              ? Icons.radio_button_checked_rounded
                                              : Icons.radio_button_unchecked_rounded,
                                          size: 18,
                                          color: isSelected ? _primaryBlue : const Color(0xFF94A3B8),
                                        ),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Text(
                                            opt['optionText']?.toString() ?? '',
                                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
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
                    ),
                  );
                },
              ),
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