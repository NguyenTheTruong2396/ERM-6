import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/realtime_service.dart';
import '../services/analytics_service.dart';

class KnowledgeAnalyticsScreen extends StatefulWidget {
  const KnowledgeAnalyticsScreen({super.key});

  @override
  State<KnowledgeAnalyticsScreen> createState() => _KnowledgeAnalyticsScreenState();
}

class _KnowledgeAnalyticsScreenState extends State<KnowledgeAnalyticsScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _completedGreen = Color(0xFF047857);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  bool _isLoading = true;
  String? _errorMessage;
  Map<String, dynamic>? _data;
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _loadData();
    _unsubRealtime = RealtimeService.subscribe(
      ['analytics', 'lessons', 'tests', 'roadmap'],
      () => _loadData(silent: true),
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  Future<void> _loadData({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });
    }

    final res = await StudentAnalyticsService.getMyKnowledge();
    if (!mounted) return;

    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
      setState(() {
        _data = res['data'] as Map<String, dynamic>;
        _errorMessage = null;
        _isLoading = false;
      });
    } else if (!silent) {
      setState(() {
        _errorMessage = res['message']?.toString() ?? 'Không tải được dữ liệu phân tích kiến thức.';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    final summary = _data?['summary'] is Map<String, dynamic>
        ? _data!['summary'] as Map<String, dynamic>
        : <String, dynamic>{};
    final skills = _data?['skillBreakdown'] is List
        ? (_data!['skillBreakdown'] as List).whereType<Map<String, dynamic>>().toList()
        : <Map<String, dynamic>>[];
    final gaps = _data?['knowledgeGaps'] is List
        ? (_data!['knowledgeGaps'] as List).whereType<Map<String, dynamic>>().toList()
        : <Map<String, dynamic>>[];
    final masteries = _data?['kcMasteries'] is List
        ? (_data!['kcMasteries'] as List).whereType<Map<String, dynamic>>().toList()
        : <Map<String, dynamic>>[];

    final overallMastery = (summary['overallKcMasteryPercent'] as num?)?.toDouble() ?? 0;
    final avgScore = (summary['averageScore'] as num?)?.toDouble() ?? 0;
    final totalExams = (summary['totalExamsTaken'] as num?)?.toInt() ?? 0;
    final completedLessons = (summary['completedLessons'] as num?)?.toInt() ?? 0;
    final totalLessons = (summary['totalLessons'] as num?)?.toInt() ?? 0;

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
          'Phân tích năng lực kiến thức',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: colors.textPrimary),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: _loadData,
        child: _isLoading
            ? const Center(child: CircularProgressIndicator())
            : _errorMessage != null
                ? ListView(
                    padding: const EdgeInsets.all(24),
                    children: [
                      const SizedBox(height: 60),
                      const Icon(Icons.analytics_outlined, size: 48, color: _textSecondary),
                      const SizedBox(height: 12),
                      Text(
                        _errorMessage!,
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: _textPrimary),
                      ),
                    ],
                  )
                : ListView(
                    padding: const EdgeInsets.all(20),
                    children: [
                      // Banner tổng quan
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [_primaryBlue, _gradientCyan],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(22),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Mức độ làm chủ kiến thức (KC)',
                              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Colors.white70),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '${overallMastery.toStringAsFixed(1)}%',
                              style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w900, color: Colors.white),
                            ),
                            const SizedBox(height: 14),
                            Row(
                              children: [
                                _buildMetricPill('Điểm TB', totalExams > 0 ? avgScore.toStringAsFixed(1) : '--'),
                                const SizedBox(width: 8),
                                _buildMetricPill('Bài thi', '$totalExams'),
                                const SizedBox(width: 8),
                                _buildMetricPill('Bài học', '$completedLessons/$totalLessons'),
                              ],
                            ),
                          ],
                        ),
                      ),

                      if (skills.isNotEmpty) ...[
                        const SizedBox(height: 22),
                        Text(
                          'Năng lực theo kỹ năng',
                          style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                        ),
                        const SizedBox(height: 10),
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: colors.card,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: colors.border),
                          ),
                          child: Column(
                            children: [
                              for (int i = 0; i < skills.length; i++) ...[
                                Builder(
                                  builder: (_) {
                                    final s = skills[i];
                                    final pct = (s['masteryPercentage'] as num?)?.toDouble() ?? 0;
                                    final fraction = (pct / 100).clamp(0.0, 1.0);
                                    return Padding(
                                      padding: EdgeInsets.only(bottom: i == skills.length - 1 ? 0 : 14),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Row(
                                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                            children: [
                                              Text(
                                                s['category']?.toString() ?? 'Kỹ năng',
                                                style: TextStyle(
                                                  fontSize: 13.5,
                                                  fontWeight: FontWeight.w800,
                                                  color: colors.textPrimary,
                                                ),
                                              ),
                                              Text(
                                                '${pct.toStringAsFixed(1)}%',
                                                style: const TextStyle(
                                                  fontSize: 13,
                                                  fontWeight: FontWeight.w900,
                                                  color: _primaryBlue,
                                                ),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(height: 6),
                                          ClipRRect(
                                            borderRadius: BorderRadius.circular(6),
                                            child: LinearProgressIndicator(
                                              value: fraction,
                                              minHeight: 8,
                                              backgroundColor: colors.border,
                                              color: pct >= 80 ? _completedGreen : _primaryBlue,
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

                      if (gaps.isNotEmpty) ...[
                        const SizedBox(height: 22),
                        Text(
                          'Kiến thức cần củng cố (${gaps.length})',
                          style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                        ),
                        const SizedBox(height: 10),
                        for (final g in gaps) _buildKcCard(g, isGap: true),
                      ],

                      const SizedBox(height: 22),
                      Text(
                        'Chi tiết đơn vị kiến thức (${masteries.length})',
                        style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                      ),
                      const SizedBox(height: 10),
                      if (masteries.isEmpty)
                        Container(
                          padding: const EdgeInsets.all(18),
                          decoration: BoxDecoration(
                            color: colors.card,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: colors.border),
                          ),
                          child: Text(
                            'Chưa có dữ liệu theo dõi KC. Em hãy làm bài kiểm tra để hệ thống đánh giá chi tiết từng đơn vị kiến thức.',
                            style: TextStyle(fontSize: 13, color: colors.textSecondary, height: 1.45),
                          ),
                        )
                      else
                        for (final k in masteries) _buildKcCard(k, isGap: k['isGap'] == true),
                    ],
                  ),
      ),
    );
  }

  Widget _buildMetricPill(String label, String value) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.2),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(value, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Colors.white)),
            Text(label, style: const TextStyle(fontSize: 11, color: Colors.white70, fontWeight: FontWeight.w600)),
          ],
        ),
      ),
    );
  }

  Widget _buildKcCard(Map<String, dynamic> k, {required bool isGap}) {
    final colors = AppThemeColors.of(context);
    final pct = (k['masteryPercent'] as num?)?.toDouble() ?? 0;
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: colors.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isGap ? const Color(0xFFFECACA) : colors.border,
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  k['kcName']?.toString() ?? k['kcCode']?.toString() ?? 'KC',
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: colors.textPrimary),
                ),
                const SizedBox(height: 3),
                Text(
                  '${k['kcCode'] ?? ''} • ${k['category'] ?? ''}${k['unitTitle'] != null ? ' • ${k['unitTitle']}' : ''}',
                  style: TextStyle(fontSize: 11.5, color: colors.textSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: isGap ? const Color(0xFFFFF1F2) : const Color(0xFFECFDF5),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              '${pct.toStringAsFixed(0)}%',
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w900,
                color: isGap ? const Color(0xFFBE123C) : _completedGreen,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
