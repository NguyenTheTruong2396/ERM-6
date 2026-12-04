import 'package:flutter/material.dart';
import '../../../core/services/realtime_service.dart';
import '../services/parent_analytics_service.dart';
import '../widgets/child_selector_sheet.dart';

class ChildProgressScreen extends StatefulWidget {
  final ChildInfo activeChild;

  const ChildProgressScreen({
    super.key,
    required this.activeChild,
  });

  @override
  State<ChildProgressScreen> createState() => _ChildProgressScreenState();
}

class _ChildProgressScreenState extends State<ChildProgressScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _completedGreen = Color(0xFF047857);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  bool _isLoading = true;
  String? _error;
  Map<String, dynamic>? _analyticsData;
  Map<String, dynamic>? _aiStudyPlan;
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _loadData();
    _unsubRealtime = RealtimeService.subscribe(
      ['analytics', 'lessons', 'tests', 'roadmap', 'family', 'users'],
      () => _loadData(silent: true),
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant ChildProgressScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.activeChild.id != widget.activeChild.id) {
      _loadData();
    }
  }

  Future<void> _loadData({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _isLoading = true;
        _error = null;
        _aiStudyPlan = null;
      });
    }

    final analyticsRes = await ParentAnalyticsService.getChildAnalytics(widget.activeChild.id);
    if (!mounted) return;

    if (analyticsRes['success'] == true && analyticsRes['data'] is Map<String, dynamic>) {
      setState(() {
        _analyticsData = analyticsRes['data'] as Map<String, dynamic>;
        _error = null;
        _isLoading = false;
      });
      // Gợi ý AI không chặn luồng hiển thị chính nếu Ollama đang tắt
      final aiRes = await ParentAnalyticsService.getChildAiStudyPlan(widget.activeChild.id);
      if (mounted && aiRes['success'] == true && aiRes['data'] is Map<String, dynamic>) {
        setState(() => _aiStudyPlan = aiRes['data'] as Map<String, dynamic>);
      }
    } else if (!silent) {
      setState(() {
        _analyticsData = null;
        _error = analyticsRes['message']?.toString() ?? 'Không tải được dữ liệu năng lực học sinh.';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final summary = _analyticsData?['summary'] is Map
        ? Map<String, dynamic>.from(_analyticsData!['summary'] as Map)
        : <String, dynamic>{};
    final kcMasteries = _analyticsData?['kcMasteries'] is List
        ? (_analyticsData!['kcMasteries'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];
    final knowledgeGaps = _analyticsData?['knowledgeGaps'] is List
        ? (_analyticsData!['knowledgeGaps'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];
    final unitProgress = _analyticsData?['unitProgress'] is List
        ? (_analyticsData!['unitProgress'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : <Map<String, dynamic>>[];

    final overallKcPercent = (summary['overallKcMasteryPercent'] as num?)?.toDouble() ?? 0;
    final completedUnits = (summary['completedUnits'] as num?)?.toInt() ?? 0;
    final totalUnits = (summary['totalUnits'] as num?)?.toInt() ?? (unitProgress.isNotEmpty ? unitProgress.length : 12);
    final aiSummaryText = _aiStudyPlan?['summary']?.toString().trim() ?? '';

    return RefreshIndicator(
      onRefresh: _loadData,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [_primaryBlue, _gradientCyan],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Năng lực kiến thức • ${widget.activeChild.name}',
                    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Colors.white),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      _statBadge('Thành thạo KC', '${overallKcPercent.toStringAsFixed(0)}%'),
                      const SizedBox(width: 8),
                      _statBadge('Lỗ hổng', '${knowledgeGaps.length} mục'),
                      const SizedBox(width: 8),
                      _statBadge('Unit SGK', '$completedUnits/$totalUnits'),
                    ],
                  ),
                ],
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
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: const Color(0xFFFECDD3)),
                ),
                child: Column(
                  children: [
                    Text(_error!, style: const TextStyle(color: Color(0xFFDC2626), fontWeight: FontWeight.w700)),
                    const SizedBox(height: 10),
                    ElevatedButton.icon(
                      onPressed: _loadData,
                      icon: const Icon(Icons.refresh_rounded, size: 18),
                      label: const Text('Thử lại'),
                    ),
                  ],
                ),
              )
            else ...[
              if (aiSummaryText.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(15),
                  margin: const EdgeInsets.only(bottom: 18),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEFF6FF),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: const Color(0xFFBFDBFE)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.auto_awesome_rounded, color: _primaryBlue, size: 18),
                          SizedBox(width: 6),
                          Text(
                            'Nhận xét & Đề xuất từ AI',
                            style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900, color: _primaryBlue),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        aiSummaryText,
                        style: const TextStyle(fontSize: 12.8, color: _textPrimary, height: 1.45),
                      ),
                    ],
                  ),
                ),
              ],

              if (unitProgress.isNotEmpty) ...[
                const Text(
                  'Tiến độ từng Unit (SGK)',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: _textPrimary),
                ),
                const SizedBox(height: 10),
                for (final unit in unitProgress) _buildUnitCard(unit),
                const SizedBox(height: 14),
              ],

              if (knowledgeGaps.isNotEmpty) ...[
                const Text(
                  'Điểm yếu cần ưu tiên ôn tập',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: _textPrimary),
                ),
                const SizedBox(height: 10),
                for (final gap in knowledgeGaps)
                  _buildKcCard(gap, highlightGap: true),
                const SizedBox(height: 14),
              ],

              const Text(
                'Chi tiết mức độ nắm vững kiến thức',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: _textPrimary),
              ),
              const SizedBox(height: 10),
              if (kcMasteries.isEmpty)
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: const Text(
                    'Chưa có dữ liệu đánh giá kiến thức. Dữ liệu sẽ cập nhật sau khi con hoàn thành bài kiểm tra.',
                    style: TextStyle(fontSize: 13, color: _textSecondary, height: 1.4),
                  ),
                )
              else
                for (final kc in kcMasteries)
                  _buildKcCard(kc, highlightGap: kc['isGap'] == true),
            ],
          ],
        ),
      ),
    );
  }

  Widget _statBadge(String label, String value) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.18),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(value, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: Colors.white)),
            Text(label, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: Colors.white70)),
          ],
        ),
      ),
    );
  }

  Widget _buildUnitCard(Map<String, dynamic> unit) {
    final unitNumber = (unit['unitNumber'] as num?)?.toInt() ?? 0;
    final unitTitle = (unit['unitTitle'] ?? '').toString();
    final completed = (unit['completedLessons'] as num?)?.toInt() ?? 0;
    final total = (unit['totalLessons'] as num?)?.toInt() ?? 0;
    final percent = ((unit['progressPercent'] as num?)?.toDouble() ?? 0).clamp(0.0, 100.0);
    final isCompleted = unit['isCompleted'] == true;

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isCompleted ? const Color(0xFFA7F3D0) : const Color(0xFFE2E8F0),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Unit $unitNumber${unitTitle.isNotEmpty ? ': $unitTitle' : ''}',
                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: _textPrimary),
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '$completed/$total bài',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w800,
                  color: isCompleted ? _completedGreen : _primaryBlue,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: percent / 100.0,
              minHeight: 7,
              backgroundColor: const Color(0xFFE2E8F0),
              valueColor: AlwaysStoppedAnimation<Color>(
                isCompleted ? _completedGreen : _primaryBlue,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildKcCard(Map<String, dynamic> kc, {required bool highlightGap}) {
    final percent = ((kc['masteryPercent'] as num?)?.toDouble() ?? 0).clamp(0.0, 100.0);
    final unitTitle = (kc['unitTitle'] ?? '').toString();
    final unitNum = kc['unitNumber'];
    final unitLabel = unitNum != null ? 'Unit $unitNum${unitTitle.isNotEmpty ? ': $unitTitle' : ''}' : unitTitle;

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: highlightGap ? const Color(0xFFFFFBEB) : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: highlightGap ? const Color(0xFFFDE68A) : const Color(0xFFE2E8F0),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  kc['kcName']?.toString() ?? 'Kiến thức',
                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: _textPrimary),
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '${percent.toStringAsFixed(0)}%',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w900,
                  color: highlightGap ? const Color(0xFFD97706) : _completedGreen,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '${kc['category'] ?? ''}${unitLabel.isNotEmpty ? ' • $unitLabel' : ''}',
            style: const TextStyle(fontSize: 11.5, color: _textSecondary),
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: percent / 100.0,
              minHeight: 7,
              backgroundColor: const Color(0xFFE2E8F0),
              valueColor: AlwaysStoppedAnimation<Color>(
                highlightGap ? const Color(0xFFD97706) : _completedGreen,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
