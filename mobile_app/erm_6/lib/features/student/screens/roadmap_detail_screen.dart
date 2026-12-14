import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/realtime_service.dart';
import '../services/roadmap_service.dart';

class RoadmapDetailScreen extends StatefulWidget {
  final int? roadmapId;
  final String badge;
  final String title;
  final String subtitle;
  final String focus;
  final String advice;
  final List tasks;
  final String? initialStatus;
  final double? masteryScore;
  final int? priorityLevel;

  const RoadmapDetailScreen({
    super.key,
    this.roadmapId,
    required this.badge,
    required this.title,
    required this.subtitle,
    required this.focus,
    required this.advice,
    required this.tasks,
    this.initialStatus,
    this.masteryScore,
    this.priorityLevel,
  });

  @override
  State<RoadmapDetailScreen> createState() => _RoadmapDetailScreenState();
}

class _RoadmapDetailScreenState extends State<RoadmapDetailScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _completedGreen = Color(0xFF047857);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  late String _status;
  late List _tasks;
  late double? _masteryScore;
  late int? _priorityLevel;
  bool _isUpdating = false;
  bool _isLoadingDetail = false;
  bool _hasChanged = false;
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _status = widget.initialStatus ?? 'IN_PROGRESS';
    _tasks = widget.tasks;
    _masteryScore = widget.masteryScore;
    _priorityLevel = widget.priorityLevel;
    if (widget.roadmapId != null) {
      _refreshDetail();
      _unsubRealtime = RealtimeService.subscribe(
        ['roadmap', 'analytics'],
        () => _refreshDetail(silent: true),
      );
    }
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  Future<void> _refreshDetail({bool silent = false}) async {
    if (!silent) setState(() => _isLoadingDetail = true);
    final res = await RoadmapService.getMyDetail(widget.roadmapId!);
    if (!mounted) return;
    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
      final d = res['data'] as Map<String, dynamic>;
      setState(() {
        _status = d['status']?.toString() ?? _status;
        _masteryScore = (d['masteryScore'] as num?)?.toDouble() ?? _masteryScore;
        _priorityLevel = (d['priorityLevel'] as num?)?.toInt() ?? _priorityLevel;
        if (d['recommendationPlaylist'] is List) {
          _tasks = d['recommendationPlaylist'] as List;
        }
        _isLoadingDetail = false;
      });
    } else {
      setState(() => _isLoadingDetail = false);
    }
  }

  Future<void> _toggleStatus() async {
    if (widget.roadmapId == null || _isUpdating) return;
    final nextStatus = _status == 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED';
    setState(() => _isUpdating = true);

    final res = await RoadmapService.updateMyStatus(
      roadmapId: widget.roadmapId!,
      status: nextStatus,
    );
    if (!mounted) return;

    setState(() => _isUpdating = false);
    if (res['success'] == true) {
      setState(() {
        _status = nextStatus;
        _hasChanged = true;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            nextStatus == 'COMPLETED'
                ? 'Đã đánh dấu hoàn thành mục lộ trình!'
                : 'Đã chuyển về trạng thái đang ôn tập.',
          ),
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message']?.toString() ?? 'Không cập nhật được trạng thái.')),
      );
    }
  }

  String _priorityLabel(int? level) {
    switch (level) {
      case 1:
        return 'Ưu tiên cao';
      case 2:
        return 'Ưu tiên vừa';
      case 3:
        return 'Củng cố thêm';
      default:
        return 'Đề xuất AI';
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    final isDynamic = widget.roadmapId != null;
    final isCompleted = _status == 'COMPLETED';

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          Navigator.pop(context, _hasChanged);
        }
      },
      child: Scaffold(
        backgroundColor: colors.background,
        appBar: AppBar(
          backgroundColor: colors.card,
          elevation: 0,
          scrolledUnderElevation: 0,
          leading: IconButton(
            icon: Icon(Icons.arrow_back_ios_new_rounded, color: colors.textPrimary, size: 20),
            onPressed: () => Navigator.pop(context, _hasChanged),
          ),
          title: Text(
            'Chi tiết lộ trình bổ trợ',
            style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
          ),
        ),
        body: _isLoadingDetail && _tasks.isEmpty
            ? const Center(child: CircularProgressIndicator())
            : SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Banner tiêu đề cột mốc lộ trình
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: isDynamic && isCompleted
                              ? const [_completedGreen, Color(0xFF10B981)]
                              : const [_primaryBlue, _gradientCyan],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(22),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 48,
                            height: 48,
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.22),
                              borderRadius: BorderRadius.circular(14),
                            ),
                            child: Center(
                              child: Text(
                                widget.badge,
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w900,
                                  color: Colors.white,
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
                                  widget.subtitle,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white70,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  widget.title,
                                  style: const TextStyle(
                                    fontSize: 17,
                                    fontWeight: FontWeight.w900,
                                    color: Colors.white,
                                  ),
                                ),
                                if (isDynamic) ...[
                                  const SizedBox(height: 8),
                                  Wrap(
                                    spacing: 8,
                                    runSpacing: 6,
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                        decoration: BoxDecoration(
                                          color: Colors.white.withValues(alpha: 0.2),
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: Text(
                                          _priorityLabel(_priorityLevel),
                                          style: const TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w800,
                                            color: Colors.white,
                                          ),
                                        ),
                                      ),
                                      if (_masteryScore != null)
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                          decoration: BoxDecoration(
                                            color: Colors.white.withValues(alpha: 0.2),
                                            borderRadius: BorderRadius.circular(10),
                                          ),
                                          child: Text(
                                            'Thành thạo: ${_masteryScore!.toStringAsFixed(0)}%',
                                            style: const TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w800,
                                              color: Colors.white,
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),

                    // Phân tích từ hệ thống AI
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: colors.isDark
                            ? const Color(0xFF78350F).withValues(alpha: 0.25)
                            : const Color(0xFFFFFBEB),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: colors.isDark
                              ? const Color(0xFFF59E0B).withValues(alpha: 0.45)
                              : const Color(0xFFFDE68A),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              const Icon(Icons.auto_awesome_rounded, size: 18, color: Color(0xFFD97706)),
                              const SizedBox(width: 8),
                              Text(
                                'Đánh giá năng lực & Mục tiêu lộ trình',
                                style: TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w900,
                                  color: colors.isDark
                                      ? const Color(0xFFFCD34D)
                                      : const Color(0xFF92400E),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Text(
                            widget.advice,
                            style: TextStyle(
                              fontSize: 13,
                              height: 1.45,
                              color: colors.isDark
                                  ? const Color(0xFFFDE68A)
                                  : const Color(0xFF78350F),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Phạm vi kiến thức rà soát
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: colors.card,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: colors.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              const Icon(Icons.track_changes_rounded, size: 18, color: _primaryBlue),
                              const SizedBox(width: 8),
                              Text(
                                'Phạm vi kiến thức tổng hợp',
                                style: TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w900,
                                  color: colors.textPrimary,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Text(
                            widget.focus,
                            style: TextStyle(
                              fontSize: 13,
                              height: 1.45,
                              color: colors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),

                    Text(
                      'Các chặng rèn luyện trong lộ trình này',
                      style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                    ),
                    const SizedBox(height: 12),

                    if (_tasks.isEmpty)
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: colors.card,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: colors.border),
                        ),
                        child: Text(
                          'Kiến thức này đang ở mức tốt. Em có thể xem lại trong SGK hoặc làm thêm bài luyện tập.',
                          style: TextStyle(fontSize: 13, color: colors.textSecondary),
                        ),
                      )
                    else
                      for (int i = 0; i < _tasks.length; i++) ...[
                        Builder(
                          builder: (_) {
                            final t = _tasks[i] is Map ? _tasks[i] as Map : <String, dynamic>{};
                            final bool isDone = isDynamic ? isCompleted : (t['done'] == true);
                            final stepTitle = (t['name'] ?? t['title'] ?? 'Bước ${i + 1}').toString();
                            final stepDetail = (t['detail'] ?? t['description'] ?? '').toString();
                            final actionType = t['actionType']?.toString();
                            final minutes = t['estimatedMinutes'];

                            return Container(
                              margin: const EdgeInsets.only(bottom: 12),
                              padding: const EdgeInsets.all(15),
                              decoration: BoxDecoration(
                                color: isDone
                                    ? (colors.isDark
                                        ? const Color(0xFF064E3B).withValues(alpha: 0.35)
                                        : const Color(0xFFF0FDF8))
                                    : colors.card,
                                borderRadius: BorderRadius.circular(18),
                                border: Border.all(
                                  color: isDone
                                      ? (colors.isDark
                                          ? const Color(0xFF10B981).withValues(alpha: 0.5)
                                          : const Color(0xFF6EE7B7))
                                      : colors.border,
                                ),
                              ),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Container(
                                    width: 38,
                                    height: 38,
                                    decoration: BoxDecoration(
                                      color: isDone
                                          ? _completedGreen
                                          : _primaryBlue.withValues(alpha: 0.1),
                                      borderRadius: BorderRadius.circular(11),
                                    ),
                                    child: Icon(
                                      isDone ? Icons.check_rounded : Icons.flag_rounded,
                                      color: isDone ? Colors.white : _primaryBlue,
                                      size: 20,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            if (actionType != null && actionType.isNotEmpty) ...[
                                              Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                                decoration: BoxDecoration(
                                                  color: const Color(0xFFEFF6FF),
                                                  borderRadius: BorderRadius.circular(6),
                                                ),
                                                child: Text(
                                                  actionType,
                                                  style: const TextStyle(
                                                    fontSize: 10.5,
                                                    fontWeight: FontWeight.w800,
                                                    color: _primaryBlue,
                                                  ),
                                                ),
                                              ),
                                              const SizedBox(width: 6),
                                            ],
                                            if (minutes != null)
                                              Text(
                                                '~$minutes phút',
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  fontWeight: FontWeight.w700,
                                                  color: colors.textSecondary,
                                                ),
                                              ),
                                          ],
                                        ),
                                        if (actionType != null || minutes != null) const SizedBox(height: 5),
                                        Text(
                                          stepTitle,
                                          style: TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w900,
                                            color: colors.textPrimary,
                                          ),
                                        ),
                                        if (stepDetail.isNotEmpty) ...[
                                          const SizedBox(height: 4),
                                          Text(
                                            stepDetail,
                                            style: TextStyle(
                                              fontSize: 12.5,
                                              color: colors.textSecondary,
                                              height: 1.4,
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                      ],

                    if (isDynamic) ...[
                      const SizedBox(height: 12),
                      ElevatedButton.icon(
                        onPressed: _isUpdating ? null : _toggleStatus,
                        icon: Icon(
                          isCompleted ? Icons.replay_rounded : Icons.check_circle_rounded,
                          size: 20,
                        ),
                        label: Text(
                          _isUpdating
                              ? 'ĐANG CẬP NHẬT...'
                              : (isCompleted
                                  ? 'MỞ LẠI ĐỂ ÔN TẬP THÊM'
                                  : 'ĐÁNH DẤU ĐÃ HOÀN THÀNH'),
                          style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: isCompleted ? const Color(0xFF475569) : _completedGreen,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 15),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
      ),
    );
  }
}
