import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/services/realtime_service.dart';
import '../../services/submission_service.dart';
import 'test_result_screen.dart';

class ExamHistoryScreen extends StatefulWidget {
  const ExamHistoryScreen({super.key});

  @override
  State<ExamHistoryScreen> createState() => _ExamHistoryScreenState();
}

class _ExamHistoryScreenState extends State<ExamHistoryScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  bool _isLoading = true;
  String? _errorMessage;
  List<Map<String, dynamic>> _items = [];
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _loadHistory();
    _unsubRealtime = RealtimeService.subscribe(
      ['tests', 'analytics'],
      () => _loadHistory(silent: true),
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  Future<void> _loadHistory({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });
    }

    final res = await SubmissionService.getHistory();
    if (!mounted) return;

    if (res['success'] == true && res['data'] is List) {
      setState(() {
        _items = (res['data'] as List).whereType<Map<String, dynamic>>().toList();
        _errorMessage = null;
        _isLoading = false;
      });
    } else if (!silent) {
      setState(() {
        _errorMessage = res['message']?.toString() ?? 'Không tải được lịch sử bài kiểm tra.';
        _isLoading = false;
      });
    }
  }

  Future<void> _openDetail(int historyId, String fallbackTitle) async {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: CircularProgressIndicator()),
    );

    final res = await SubmissionService.getHistoryDetail(historyId);
    if (!mounted) return;
    Navigator.pop(context);

    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
      final d = res['data'] as Map<String, dynamic>;
      final details = d['details'] is List
          ? (d['details'] as List).whereType<Map<String, dynamic>>().toList()
          : <Map<String, dynamic>>[];

      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => TestResultScreen(
            unitTitle: d['title']?.toString() ?? fallbackTitle,
            correctCount: (d['totalCorrect'] as num?)?.toInt() ?? 0,
            totalQuestions: (d['totalQuestions'] as num?)?.toInt() ?? details.length,
            score: (d['score'] as num?)?.toDouble(),
            passingScore: (d['passingScore'] as num?)?.toDouble(),
            isPassed: d['isPassed'] as bool?,
            timeSpentSeconds: (d['timeSpentSeconds'] as num?)?.toInt(),
            reviewDetails: details,
            popLabel: 'QUAY LẠI LỊCH SỬ',
          ),
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message']?.toString() ?? 'Không tải được chi tiết bài thi.')),
      );
    }
  }

  String _formatDate(dynamic raw) {
    if (raw == null) return '';
    final dt = DateTime.tryParse(raw.toString())?.toLocal();
    if (dt == null) return raw.toString();
    final d = dt.day.toString().padLeft(2, '0');
    final m = dt.month.toString().padLeft(2, '0');
    final y = dt.year;
    final h = dt.hour.toString().padLeft(2, '0');
    final min = dt.minute.toString().padLeft(2, '0');
    return '$d/$m/$y • $h:$min';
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
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Lịch sử bài kiểm tra',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: colors.textPrimary),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: _loadHistory,
        child: _isLoading
            ? const Center(child: CircularProgressIndicator())
            : _errorMessage != null
                ? ListView(
                    padding: const EdgeInsets.all(24),
                    children: [
                      const SizedBox(height: 60),
                      Icon(Icons.error_outline_rounded, size: 48, color: colors.textSecondary),
                      const SizedBox(height: 12),
                      Text(
                        _errorMessage!,
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: colors.textPrimary),
                      ),
                    ],
                  )
                : _items.isEmpty
                    ? ListView(
                        padding: const EdgeInsets.all(24),
                        children: [
                          const SizedBox(height: 60),
                          Icon(Icons.assignment_outlined, size: 52, color: colors.textSecondary),
                          const SizedBox(height: 12),
                          Text(
                            'Em chưa có bài kiểm tra nào đã nộp.\nHãy hoàn thành các Unit để mở khóa bài kiểm tra nhé!',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 14, color: colors.textSecondary, height: 1.5),
                          ),
                        ],
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.all(20),
                        itemCount: _items.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 12),
                        itemBuilder: (context, index) {
                          final item = _items[index];
                          final historyId = (item['historyId'] as num?)?.toInt() ?? 0;
                          final title = item['title']?.toString() ?? 'Bài kiểm tra';
                          final score = (item['score'] as num?)?.toDouble() ?? 0;
                          final totalCorrect = (item['totalCorrect'] as num?)?.toInt() ?? 0;
                          final totalWrong = (item['totalWrong'] as num?)?.toInt() ?? 0;
                          final total = totalCorrect + totalWrong;
                          final timeSpent = (item['timeSpentSeconds'] as num?)?.toInt() ?? 0;
                          final isPassed = score >= 5.0;

                          return InkWell(
                            borderRadius: BorderRadius.circular(18),
                            onTap: historyId > 0 ? () => _openDetail(historyId, title) : null,
                            child: Container(
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: colors.card,
                                borderRadius: BorderRadius.circular(18),
                                border: Border.all(color: colors.border),
                              ),
                              child: Row(
                                children: [
                                  Container(
                                    width: 54,
                                    height: 54,
                                    decoration: BoxDecoration(
                                      color: isPassed
                                          ? (colors.isDark
                                              ? const Color(0xFF064E3B).withValues(alpha: 0.45)
                                              : const Color(0xFFECFDF5))
                                          : (colors.isDark
                                              ? const Color(0xFF7F1D1D).withValues(alpha: 0.4)
                                              : const Color(0xFFFFF1F2)),
                                      borderRadius: BorderRadius.circular(14),
                                    ),
                                    child: Center(
                                      child: Text(
                                        score.toStringAsFixed(1),
                                        style: TextStyle(
                                          fontSize: 17,
                                          fontWeight: FontWeight.w900,
                                          color: isPassed ? const Color(0xFF047857) : const Color(0xFFBE123C),
                                        ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 14),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          title,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w800,
                                            color: colors.textPrimary,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          'Đúng $totalCorrect/$total câu • ${timeSpent ~/ 60}p ${timeSpent % 60}s',
                                          style: TextStyle(fontSize: 12, color: colors.textSecondary),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          _formatDate(item['submittedAt']),
                                          style: TextStyle(fontSize: 11.5, color: colors.textSecondary),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const Icon(Icons.chevron_right_rounded, color: _primaryBlue),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
      ),
    );
  }
}
