import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';

class TestResultScreen extends StatelessWidget {
  final String unitTitle;
  final int correctCount;
  final int totalQuestions;
  final double? score;
  final double? passingScore;
  final bool? isPassed;
  final int? timeSpentSeconds;
  final List reviewDetails;
  final List savedRoadmap;
  final String? warningMessage;
  final String popLabel;

  const TestResultScreen({
    super.key,
    required this.unitTitle,
    required this.correctCount,
    required this.totalQuestions,
    this.score,
    this.passingScore,
    this.isPassed,
    this.timeSpentSeconds,
    this.reviewDetails = const [],
    this.savedRoadmap = const [],
    this.warningMessage,
    this.popLabel = 'QUAY LẠI BÀI HỌC',
  });

  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  String _formatDuration(int sec) {
    final m = sec ~/ 60;
    final s = sec % 60;
    if (m <= 0) return '${s}s';
    return '${m}p ${s.toString().padLeft(2, '0')}s';
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    final safeTotal = totalQuestions > 0 ? totalQuestions : 1;
    final computedScore = score ?? ((correctCount / safeTotal) * 10);
    final scoreText = computedScore.toStringAsFixed(1);
    final passed = isPassed ?? (computedScore >= (passingScore ?? 5.0));

    return Scaffold(
      backgroundColor: colors.background,
      appBar: AppBar(
        backgroundColor: colors.card,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: colors.textPrimary, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Kết quả & Đáp án chi tiết',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: colors.textPrimary),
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
                    '$scoreText / 10',
                    style: const TextStyle(fontSize: 38, fontWeight: FontWeight.w900, color: Colors.white),
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: passed
                          ? const Color(0xFF10B981).withValues(alpha: 0.28)
                          : const Color(0xFFEF4444).withValues(alpha: 0.28),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      passed ? 'ĐẠT YÊU CẦU' : 'CẦN ÔN TẬP THÊM',
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w900,
                        color: Colors.white,
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    timeSpentSeconds != null
                        ? 'Đúng $correctCount / $totalQuestions câu • Thời gian: ${_formatDuration(timeSpentSeconds!)}'
                        : 'Trả lời đúng $correctCount / $totalQuestions câu hỏi',
                    style: const TextStyle(fontSize: 13.5, color: Colors.white, fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            ),

            if (warningMessage != null && warningMessage!.isNotEmpty) ...[
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFFBEB),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFFDE68A)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.info_outline_rounded, color: Color(0xFFD97706), size: 20),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        warningMessage!,
                        style: const TextStyle(fontSize: 12.5, color: Color(0xFF92400E), fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                ),
              ),
            ],

            if (savedRoadmap.isNotEmpty) ...[
              const SizedBox(height: 18),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: colors.isDark
                      ? const Color(0xFF1E3A8A).withValues(alpha: 0.3)
                      : const Color(0xFFF0F9FF),
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(
                    color: colors.isDark
                        ? const Color(0xFF3B82F6).withValues(alpha: 0.4)
                        : const Color(0xFFBAE6FD),
                  ),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: _primaryBlue.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(Icons.auto_awesome_rounded, color: _primaryBlue, size: 20),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Đã cập nhật Lộ trình học tập AI',
                            style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Hệ thống đã phân tích ${savedRoadmap.length} đơn vị kiến thức và lưu gợi ý ôn tập vào mục Lộ trình cá nhân của em.',
                            style: TextStyle(fontSize: 12.5, color: colors.textSecondary, height: 1.4),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],

            const SizedBox(height: 22),
            if (reviewDetails.isNotEmpty) ...[
              Text(
                'Đáp án & Lời giải chi tiết',
                style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
              ),
              const SizedBox(height: 12),
              for (final item in reviewDetails) ...[
                Builder(
                  builder: (_) {
                    final isCorrect = item['isCorrect'] == true;
                    final selectedText = (item['selectedOptionText'] ?? item['spokenText'])?.toString() ?? '';
                    final correctText = item['correctOptionText']?.toString() ?? '';
                    final speakingFeedback = item['speakingFeedback']?.toString() ?? '';
                    final explanation = item['explanation']?.toString() ?? '';

                    return Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(15),
                      decoration: BoxDecoration(
                        color: colors.card,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: isCorrect
                              ? (colors.isDark
                                  ? const Color(0xFF10B981).withValues(alpha: 0.5)
                                  : const Color(0xFF6EE7B7))
                              : (colors.isDark
                                  ? const Color(0xFFF43F5E).withValues(alpha: 0.5)
                                  : const Color(0xFFFECDD3)),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Icon(
                                isCorrect ? Icons.check_circle_rounded : Icons.cancel_rounded,
                                size: 18,
                                color: isCorrect ? const Color(0xFF059669) : const Color(0xFFDC2626),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Câu ${item['orderNumber']}. ${item['content']}',
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: colors.textPrimary,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          if (selectedText.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Text(
                              'Em đã chọn: $selectedText',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: isCorrect ? const Color(0xFF059669) : const Color(0xFFDC2626),
                              ),
                            ),
                          ] else if (!isCorrect) ...[
                            const SizedBox(height: 8),
                            const Text(
                              'Em chưa trả lời câu này',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFFDC2626),
                              ),
                            ),
                          ],
                          if (correctText.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              'Đáp án đúng: $correctText',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF059669),
                              ),
                            ),
                          ],
                          if (speakingFeedback.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Text(
                              'Nhận xét phát âm: $speakingFeedback',
                              style: const TextStyle(fontSize: 12.5, color: _primaryBlue, height: 1.4),
                            ),
                          ],
                          if (explanation.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Text(
                              explanation,
                              style: TextStyle(fontSize: 12.5, color: colors.textSecondary, height: 1.4),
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
              child: Text(
                popLabel,
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
