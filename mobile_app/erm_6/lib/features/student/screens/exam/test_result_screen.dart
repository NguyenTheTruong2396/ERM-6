import 'package:flutter/material.dart';

class TestResultScreen extends StatelessWidget {
  final String unitTitle;
  final int correctCount;
  final int totalQuestions;
  final List reviewDetails;

  const TestResultScreen({
    super.key,
    required this.unitTitle,
    required this.correctCount,
    required this.totalQuestions,
    this.reviewDetails = const [],
  });

  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  @override
  Widget build(BuildContext context) {
    final safeTotal = totalQuestions > 0 ? totalQuestions : 1;
    final score = ((correctCount / safeTotal) * 10).toStringAsFixed(1);

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        scrolledUnderElevation: 0,
        automaticallyImplyLeading: false,
        title: const Text(
          'Kết quả & Đáp án chi tiết',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: _textPrimary),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [_primaryBlue, _gradientCyan],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(24),
              ),
              child: Column(
                children: [
                  Text(
                    unitTitle,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 14, color: Colors.white70, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    '$score / 10',
                    style: const TextStyle(fontSize: 38, fontWeight: FontWeight.w900, color: Colors.white),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Trả lời đúng $correctCount / $totalQuestions câu hỏi',
                    style: const TextStyle(fontSize: 13.5, color: Colors.white, fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 22),
            if (reviewDetails.isNotEmpty) ...[
              const Text(
                'Đáp án & Lời giải chi tiết',
                style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: _textPrimary),
              ),
              const SizedBox(height: 12),
              for (final item in reviewDetails) ...[
                Builder(
                  builder: (_) {
                    final isCorrect = item['isCorrect'] == true;
                    final correctText = item['correctOptionText']?.toString() ?? '';
                    final explanation = item['explanation']?.toString() ?? '';

                    return Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(15),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: isCorrect ? const Color(0xFF6EE7B7) : const Color(0xFFFECDD3),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Câu ${item['orderNumber']}. ${item['content']}',
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: _textPrimary),
                          ),
                          if (correctText.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Text(
                              'Đáp án đúng: $correctText',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF059669),
                              ),
                            ),
                          ],
                          if (explanation.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Text(
                              explanation,
                              style: const TextStyle(fontSize: 12.5, color: _textSecondary, height: 1.4),
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                ),
              ],
            ],
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: () => Navigator.pop(context),
              style: ElevatedButton.styleFrom(
                backgroundColor: _primaryBlue,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              child: const Text(
                'QUAY LẠI BÀI HỌC',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
              ),
            ),
          ],
        ),
      ),
    );
  }
}