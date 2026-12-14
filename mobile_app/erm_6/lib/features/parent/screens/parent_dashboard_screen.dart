import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/realtime_service.dart';
import '../services/parent_analytics_service.dart';
import '../widgets/child_selector_sheet.dart';

class ParentDashboardScreen extends StatefulWidget {
  final ChildInfo activeChild;
  final int totalChildren;
  final VoidCallback onSwitchChild;

  const ParentDashboardScreen({
    super.key,
    required this.activeChild,
    required this.totalChildren,
    required this.onSwitchChild,
  });

  @override
  State<ParentDashboardScreen> createState() => _ParentDashboardScreenState();
}

class _ParentDashboardScreenState extends State<ParentDashboardScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  bool _isLoading = true;
  String? _error;
  Map<String, dynamic>? _analyticsData;
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _loadChildAnalytics();
    _unsubRealtime = RealtimeService.subscribe(
      ['analytics', 'lessons', 'tests', 'roadmap', 'family', 'users', 'classes'],
      () => _loadChildAnalytics(silent: true),
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant ParentDashboardScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.activeChild.id != widget.activeChild.id) {
      _loadChildAnalytics();
    }
  }

  Future<void> _loadChildAnalytics({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _isLoading = true;
        _error = null;
      });
    }

    final res = await ParentAnalyticsService.getChildAnalytics(widget.activeChild.id);
    if (!mounted) return;

    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
      setState(() {
        _analyticsData = res['data'] as Map<String, dynamic>;
        _error = null;
        _isLoading = false;
      });
    } else if (!silent) {
      setState(() {
        _analyticsData = null;
        _error = res['message']?.toString() ?? 'Không tải được dữ liệu học tập.';
        _isLoading = false;
      });
    }
  }

  String _formatDateShort(dynamic raw) {
    if (raw == null) return '';
    final dt = DateTime.tryParse(raw.toString())?.toLocal();
    if (dt == null) return '';
    return '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final summary = _analyticsData?['summary'] is Map
        ? Map<String, dynamic>.from(_analyticsData!['summary'] as Map)
        : <String, dynamic>{};
    final recentExams = _analyticsData?['recentExams'] is List
        ? (_analyticsData!['recentExams'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];
    final skillBreakdown = _analyticsData?['skillBreakdown'] is List
        ? (_analyticsData!['skillBreakdown'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];
    final knowledgeGaps = _analyticsData?['knowledgeGaps'] is List
        ? (_analyticsData!['knowledgeGaps'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];

    final completedLessons = (summary['completedLessons'] as num?)?.toInt() ?? 0;
    final totalLessons = (summary['totalLessons'] as num?)?.toInt() ?? 0;
    final completedUnits = (summary['completedUnits'] as num?)?.toInt() ?? 0;
    final totalUnits = (summary['totalUnits'] as num?)?.toInt() ?? 12;
    final lessonRate = (summary['lessonCompletionRate'] as num?)?.toDouble() ?? 0;
    final totalExamsTaken = (summary['totalExamsTaken'] as num?)?.toInt() ?? 0;
    final averageScore = (summary['averageScore'] as num?)?.toDouble() ?? 0;
    final highestScore = (summary['highestScore'] as num?)?.toDouble() ?? 0;

    final trackedSkills = skillBreakdown
        .where((s) => ((s['trackedRecords'] as num?)?.toInt() ?? 0) > 0)
        .toList()
      ..sort((a, b) => ((b['masteryPercentage'] as num?) ?? 0).compareTo((a['masteryPercentage'] as num?) ?? 0));

    final String strengthsText = trackedSkills.isEmpty
        ? 'Chưa đủ dữ liệu bài làm để tổng hợp điểm mạnh.'
        : trackedSkills
            .take(2)
            .map((s) => '${s['category']} (${((s['masteryPercentage'] as num?) ?? 0).toStringAsFixed(0)}%)')
            .join(' • ');

    final String gapsText = knowledgeGaps.isEmpty
        ? (totalExamsTaken == 0
            ? 'Hệ thống sẽ tự động phân tích phần kiến thức con hay sai sau khi nộp bài.'
            : 'Chưa phát hiện lỗ hổng kiến thức nào dưới ngưỡng chuẩn!')
        : knowledgeGaps
            .take(3)
            .map((g) => '• ${g['kcName']} (${g['category']} - ${((g['masteryPercent'] as num?) ?? 0).toStringAsFixed(0)}%)')
            .join('\n');

    final chartExams = recentExams.take(8).toList().reversed.toList();

    return RefreshIndicator(
      onRefresh: _loadChildAnalytics,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // 1. Thẻ xanh Học sinh liên kết (Bấm vào để đổi con khác)
            GestureDetector(
              onTap: widget.onSwitchChild,
              child: Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [_primaryBlue, _gradientCyan],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(22),
                  boxShadow: [
                    BoxShadow(
                      color: _primaryBlue.withValues(alpha: 0.22),
                      blurRadius: 14,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    Container(
                      width: 50,
                      height: 50,
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: const Icon(Icons.school_rounded, color: Colors.white, size: 26),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            widget.activeChild.name,
                            style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900, color: Colors.white),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            widget.activeChild.className,
                            style: const TextStyle(fontSize: 12, color: Colors.white70),
                          ),
                        ],
                      ),
                    ),
                    if (widget.totalChildren > 1)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.swap_horiz_rounded, color: Colors.white, size: 16),
                            SizedBox(width: 4),
                            Text(
                              'Đổi con',
                              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Colors.white),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 18),

            if (_isLoading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 48),
                child: Center(child: CircularProgressIndicator(color: _primaryBlue)),
              )
            else if (_error != null)
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: AppThemeColors.of(context).card,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: const Color(0xFFFECDD3)),
                ),
                child: Column(
                  children: [
                    Text(
                      _error!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 13, color: Color(0xFFDC2626), fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton.icon(
                      onPressed: _loadChildAnalytics,
                      icon: const Icon(Icons.refresh_rounded, size: 18),
                      label: const Text('Thử lại'),
                    ),
                  ],
                ),
              )
            else ...[
              // 2. Dashboard theo dõi tiến độ SGK & Điểm trung bình
              Row(
                children: [
                  Expanded(
                    child: _MetricCard(
                      title: 'Tiến độ SGK',
                      value: '$completedUnits / $totalUnits',
                      subtitle: '$completedLessons/$totalLessons bài (${lessonRate.toStringAsFixed(0)}%)',
                      icon: Icons.menu_book_rounded,
                      color: _primaryBlue,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _MetricCard(
                      title: 'Điểm trung bình',
                      value: totalExamsTaken > 0 ? averageScore.toStringAsFixed(1) : '--',
                      subtitle: totalExamsTaken > 0
                          ? '$totalExamsTaken bài • Cao nhất ${highestScore.toStringAsFixed(1)}'
                          : 'Chưa có bài kiểm tra',
                      icon: Icons.insights_rounded,
                      color: const Color(0xFF0284C7),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 22),

              // 3. Biểu đồ theo dõi tiến trình điểm số theo thời gian
              const Text(
                'Biểu đồ tiến trình điểm số',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: _textPrimary),
              ),
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: chartExams.isEmpty
                    ? const Padding(
                        padding: EdgeInsets.symmetric(vertical: 26),
                        child: Column(
                          children: [
                            Icon(Icons.show_chart_rounded, size: 36, color: Color(0xFF94A3B8)),
                            SizedBox(height: 8),
                            Text(
                              'Chưa có dữ liệu điểm theo thời gian',
                              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: _textPrimary),
                            ),
                            SizedBox(height: 4),
                            Text(
                              'Biểu đồ sẽ tự động hiển thị sau khi con hoàn thành bài kiểm tra đầu tiên.',
                              textAlign: TextAlign.center,
                              style: TextStyle(fontSize: 12, color: _textSecondary),
                            ),
                          ],
                        ),
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          SizedBox(
                            height: 135,
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                              children: [
                                for (final ex in chartExams) ...[
                                  Builder(
                                    builder: (_) {
                                      final score = ((ex['score'] as num?)?.toDouble() ?? 0).clamp(0.0, 10.0);
                                      final ratio = score / 10.0;
                                      final barColor = score >= 8.0
                                          ? const Color(0xFF059669)
                                          : (score >= 5.0 ? _primaryBlue : const Color(0xFFDC2626));
                                      return Expanded(
                                        child: Padding(
                                          padding: const EdgeInsets.symmetric(horizontal: 4),
                                          child: Column(
                                            mainAxisAlignment: MainAxisAlignment.end,
                                            children: [
                                              Text(
                                                score.toStringAsFixed(1),
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  fontWeight: FontWeight.w900,
                                                  color: barColor,
                                                ),
                                              ),
                                              const SizedBox(height: 4),
                                              Container(
                                                height: (84 * ratio).clamp(8.0, 84.0),
                                                decoration: BoxDecoration(
                                                  color: barColor,
                                                  borderRadius: BorderRadius.circular(7),
                                                ),
                                              ),
                                              const SizedBox(height: 6),
                                              Text(
                                                _formatDateShort(ex['submittedAt']),
                                                style: const TextStyle(fontSize: 10.5, color: _textSecondary),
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
                          const Divider(height: 22),
                          for (final ex in recentExams.take(4))
                            Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      ex['examTitle']?.toString() ?? 'Bài kiểm tra',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: _textPrimary),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    '${((ex['score'] as num?) ?? 0).toStringAsFixed(1)}đ (${ex['totalCorrect'] ?? 0} câu đúng)',
                                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: _primaryBlue),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
              ),
              const SizedBox(height: 22),

              // 4. Báo cáo phân tích
              Text(
                'Báo cáo phân tích năng lực',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: AppThemeColors.of(context).textPrimary),
              ),
              const SizedBox(height: 10),
              _AnalysisCard(
                title: 'Điểm mạnh của con',
                description: strengthsText,
                icon: Icons.thumb_up_alt_outlined,
                accentColor: const Color(0xFF059669),
                bgColor: const Color(0xFFECFDF5),
              ),
              const SizedBox(height: 10),
              _AnalysisCard(
                title: 'Kiến thức cần cải thiện',
                description: gapsText,
                icon: Icons.lightbulb_outline_rounded,
                accentColor: const Color(0xFFD97706),
                bgColor: const Color(0xFFFFFBEB),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _MetricCard extends StatelessWidget {
  final String title;
  final String value;
  final String subtitle;
  final IconData icon;
  final Color color;

  const _MetricCard({
    required this.title,
    required this.value,
    required this.subtitle,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: colors.card,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: colors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: color.withValues(alpha: colors.isDark ? 0.2 : 0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color, size: 20),
          ),
          const SizedBox(height: 12),
          Text(title, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: colors.textSecondary)),
          const SizedBox(height: 4),
          Text(value, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: colors.textPrimary)),
          const SizedBox(height: 2),
          Text(subtitle, style: TextStyle(fontSize: 11, color: colors.textMuted)),
        ],
      ),
    );
  }
}

class _AnalysisCard extends StatelessWidget {
  final String title;
  final String description;
  final IconData icon;
  final Color accentColor;
  final Color bgColor;

  const _AnalysisCard({
    required this.title,
    required this.description,
    required this.icon,
    required this.accentColor,
    required this.bgColor,
  });

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: colors.card,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: colors.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: colors.isDark ? accentColor.withValues(alpha: 0.18) : bgColor,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: accentColor, size: 20),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: accentColor)),
                const SizedBox(height: 4),
                Text(
                  description,
                  style: TextStyle(fontSize: 12.5, color: colors.textSecondary, height: 1.4),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
