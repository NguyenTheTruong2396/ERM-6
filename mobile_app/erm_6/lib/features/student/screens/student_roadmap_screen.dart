import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/realtime_service.dart';
import '../services/lesson_service.dart';
import '../services/roadmap_service.dart';
import '../services/submission_service.dart';
import 'roadmap_detail_screen.dart';

class StudentRoadmapScreen extends StatefulWidget {
  const StudentRoadmapScreen({super.key});

  @override
  State<StudentRoadmapScreen> createState() => _StudentRoadmapScreenState();
}

class _StudentRoadmapScreenState extends State<StudentRoadmapScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _completedGreen = Color(0xFF047857);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  bool _isLoading = true;
  List<Map<String, dynamic>> _aiRoadmaps = [];
  Map<String, dynamic>? _summary;
  Map<int, String> _unitStatusByNumber = {};
  Map<int, int> _unitDbIdByNumber = {};
  Map<int, int> _reviewDbIdByNumber = {};
  List<Map<String, dynamic>> _examHistory = [];
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _loadRoadmapData();
    _unsubRealtime = RealtimeService.subscribe(
      ['roadmap', 'lessons', 'tests', 'analytics', 'classes'],
      _loadRoadmapData,
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  Future<void> _loadRoadmapData() async {
    final results = await Future.wait([
      RoadmapService.getMyRoadmap(),
      RoadmapService.getMySummary(),
      LessonService.getUnits(),
      SubmissionService.getHistory(),
    ]);
    if (!mounted) return;

    final roadmapRes = results[0];
    final summaryRes = results[1];
    final unitsRes = results[2];
    final historyRes = results[3];

    List<Map<String, dynamic>>? parsedRoadmaps;
    if (roadmapRes['success'] == true && roadmapRes['data'] is List) {
      parsedRoadmaps = [];
      for (final item in roadmapRes['data'] as List) {
        if (item is Map<String, dynamic>) parsedRoadmaps.add(item);
      }
    }

    List<Map<String, dynamic>>? parsedHistory;
    if (historyRes['success'] == true && historyRes['data'] is List) {
      parsedHistory = [];
      for (final item in historyRes['data'] as List) {
        if (item is Map<String, dynamic>) parsedHistory.add(item);
      }
    }

    Map<int, String>? unitStatusMap;
    Map<int, int>? unitDbMap;
    Map<int, int>? reviewDbMap;
    if (unitsRes['success'] == true && unitsRes['data'] is List) {
      unitStatusMap = {};
      unitDbMap = {};
      reviewDbMap = {};
      bool foundCurrent = false;
      for (final u in unitsRes['data'] as List) {
        if (u is! Map<String, dynamic>) continue;
        final uId = (u['id'] as num?)?.toInt();
        final uNum = (u['unitNumber'] as num?)?.toInt();
        final title = (u['title'] ?? '').toString().toLowerCase();
        if (uId != null && title.contains('review')) {
          final match = RegExp(r'review\s*(\d+)').firstMatch(title);
          final rNum = int.tryParse(match?.group(1) ?? '');
          if (rNum != null) reviewDbMap[rNum] = uId;
        }
        if (uNum == null) continue;
        if (uId != null) unitDbMap[uNum] = uId;
        if (uNum > 12) continue;

        final total = (u['totalLessons'] as num?)?.toInt() ?? 0;
        final done = (u['completedLessons'] as num?)?.toInt() ?? 0;
        if (total > 0 && done >= total) {
          unitStatusMap[uNum] = 'done';
        } else if (!foundCurrent) {
          unitStatusMap[uNum] = 'current';
          foundCurrent = true;
        } else {
          unitStatusMap[uNum] = 'locked';
        }
      }
    }

    setState(() {
      if (parsedRoadmaps != null) _aiRoadmaps = parsedRoadmaps;
      if (summaryRes['success'] == true && summaryRes['data'] is Map<String, dynamic>) {
        _summary = summaryRes['data'] as Map<String, dynamic>;
      }
      if (unitStatusMap != null) _unitStatusByNumber = unitStatusMap;
      if (unitDbMap != null) _unitDbIdByNumber = unitDbMap;
      if (reviewDbMap != null) _reviewDbIdByNumber = reviewDbMap;
      if (parsedHistory != null) _examHistory = parsedHistory;
      _isLoading = false;
    });
  }

  bool _hasReviewSubmission(int reviewNum, String milestoneKey) {
    final upperKey = milestoneKey.toUpperCase();
    for (final h in _examHistory) {
      final examType = (h['examType'] ?? '').toString().toUpperCase();
      final title = (h['title'] ?? '').toString().toLowerCase();
      if (examType.contains(upperKey)) return true;
      if (reviewNum == 0) {
        if (examType.contains('FINAL') || title.contains('tổng kết') || title.contains('tong ket')) {
          return true;
        }
      } else {
        final range = reviewNum == 1
            ? '1 - 3'
            : (reviewNum == 2 ? '4 - 6' : (reviewNum == 3 ? '7 - 9' : '10 - 12'));
        if (title.contains('review $reviewNum') || title.contains(range)) {
          return true;
        }
      }
    }
    return false;
  }

  bool _isMilestoneUnlocked(String badge, List<int> requiredUnits, int reviewNum, String milestoneKey) {
    final allUnitsDone = requiredUnits.every((u) => _unitStatusByNumber[u] == 'done');
    if (!allUnitsDone) return false;
    if (badge == '★') {
      return _hasReviewSubmission(0, milestoneKey) ||
          (_hasReviewSubmission(1, 'MILESTONE_1_3') &&
              _hasReviewSubmission(2, 'MILESTONE_4_6') &&
              _hasReviewSubmission(3, 'MILESTONE_7_9') &&
              _hasReviewSubmission(4, 'MILESTONE_10_12'));
    }
    return _hasReviewSubmission(reviewNum, milestoneKey);
  }

  List<Map<String, dynamic>> _aiItemsForMilestone(String badge, List<int> units, int reviewNum) {
    if (badge == '★') return _aiRoadmaps;
    final allowedDbIds = <int>{
      for (final u in units) _unitDbIdByNumber[u] ?? u,
      if (_reviewDbIdByNumber.containsKey(reviewNum)) _reviewDbIdByNumber[reviewNum]!,
    };
    return _aiRoadmaps.where((item) {
      final uid = (item['unitId'] as num?)?.toInt();
      return uid != null && allowedDbIds.contains(uid);
    }).toList();
  }

  Future<void> _openMilestoneAiRoadmap(
    BuildContext context,
    Map<String, dynamic> milestone,
  ) async {
    final badge = milestone['badge'].toString();
    final requiredUnits = List<int>.from(milestone['units'] as List);
    final reviewNum = milestone['reviewNum'] as int;
    final matchedAi = _aiItemsForMilestone(badge, requiredUnits, reviewNum);

    if (matchedAi.length == 1) {
      await _openAiRoadmapItem(context, matchedAi.first);
      return;
    }

    if (matchedAi.length > 1) {
      await showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.white,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        builder: (sheetCtx) {
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    milestone['title'].toString(),
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: _textPrimary),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Chọn chuyên đề AI đề xuất bên dưới để xem chi tiết (${matchedAi.length} mục):',
                    style: const TextStyle(fontSize: 12.5, color: _textSecondary),
                  ),
                  const SizedBox(height: 12),
                  Flexible(
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: matchedAi.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 8),
                      itemBuilder: (_, idx) {
                        final item = matchedAi[idx];
                        final mastery = (item['masteryScore'] as num?)?.toDouble() ?? 0;
                        final isDone = item['status'] == 'COMPLETED';
                        return ListTile(
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                            side: BorderSide(
                              color: isDone ? const Color(0xFF6EE7B7) : const Color(0xFFE2E8F0),
                            ),
                          ),
                          tileColor: isDone ? const Color(0xFFF0FDF8) : const Color(0xFFF8FAFC),
                          leading: Icon(
                            isDone ? Icons.check_circle_rounded : Icons.psychology_rounded,
                            color: isDone ? _completedGreen : _primaryBlue,
                          ),
                          title: Text(
                            item['kcName']?.toString() ?? 'Kiến thức cần ôn',
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800),
                          ),
                          subtitle: Text(
                            '${item['kcCategory'] ?? ''} • Thành thạo ${mastery.toStringAsFixed(0)}%',
                            style: const TextStyle(fontSize: 12, color: _textSecondary),
                          ),
                          trailing: const Icon(Icons.chevron_right_rounded),
                          onTap: () {
                            Navigator.pop(sheetCtx);
                            _openAiRoadmapItem(context, item);
                          },
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      );
      return;
    }

    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => RoadmapDetailScreen(
          badge: badge,
          title: milestone['title'].toString(),
          subtitle: milestone['subtitle'].toString(),
          focus: 'Phạm vi: Unit ${requiredUnits.first} – Unit ${requiredUnits.last}.',
          advice: 'Em đã hoàn thành các Unit và bài kiểm tra Review của cột mốc này. Hiện hệ thống AI không ghi nhận điểm yếu cần bổ trợ thêm.',
          tasks: const [],
        ),
      ),
    );
  }

  Future<void> _openAiRoadmapItem(BuildContext context, Map<String, dynamic> item) async {
    final roadmapId = (item['id'] as num?)?.toInt();
    final kcCode = item['kcCode']?.toString() ?? 'KC';
    final kcName = item['kcName']?.toString() ?? 'Chủ đề ôn tập';
    final kcCategory = item['kcCategory']?.toString() ?? 'Kiến thức';
    final mastery = (item['masteryScore'] as num?)?.toDouble() ?? 0;
    final priority = (item['priorityLevel'] as num?)?.toInt() ?? 2;
    final status = item['status']?.toString() ?? 'IN_PROGRESS';
    final playlist = item['recommendationPlaylist'] is List ? item['recommendationPlaylist'] as List : [];

    final changed = await Navigator.push<bool>(
      context,
      MaterialPageRoute(
        builder: (_) => RoadmapDetailScreen(
          roadmapId: roadmapId,
          badge: kcCode.length > 4 ? kcCode.substring(0, 4) : kcCode,
          title: kcName,
          subtitle: '$kcCategory • MÃ $kcCode',
          focus: 'Chuyên đề $kcCategory ($kcCode) • Mức độ thành thạo hiện tại: ${mastery.toStringAsFixed(0)}%.',
          advice: status == 'COMPLETED'
              ? 'Em đã hoàn thành mục tiêu cho phần kiến thức này. Tiếp tục duy trì phong độ nhé!'
              : 'AI phát hiện phần kiến thức này cần được củng cố thêm. Hãy hoàn thành các chặng bên dưới để nâng điểm thành thạo.',
          tasks: playlist,
          initialStatus: status,
          masteryScore: mastery,
          priorityLevel: priority,
        ),
      ),
    );
    if (changed == true) {
      _loadRoadmapData();
    }
  }

  String _statusForUnit(int unitNumber, String fallback) {
    return _unitStatusByNumber[unitNumber] ?? fallback;
  }

  @override
  Widget build(BuildContext context) {
    final roadmapItems = [
      {'badge': '1', 'title': 'Unit 1: My New School', 'status': _statusForUnit(1, 'current')},
      {'badge': '2', 'title': 'Unit 2: My House', 'status': _statusForUnit(2, 'locked')},
      {'badge': '3', 'title': 'Unit 3: My Friends', 'status': _statusForUnit(3, 'locked')},
      {
        'badge': 'R1',
        'title': 'Review 1 • Lộ trình bổ trợ Unit 1 - 3',
        'subtitle': 'CỘT MỐC LỘ TRÌNH SỐ 1',
        'status': 'review',
        'units': const [1, 2, 3],
        'reviewNum': 1,
        'milestoneKey': 'MILESTONE_1_3',
        'lockHint': 'Hoàn thành Unit 1 - 3 & làm bài Review 1 để mở khóa',
      },
      {'badge': '4', 'title': 'Unit 4: My Neighbourhood', 'status': _statusForUnit(4, 'locked')},
      {'badge': '5', 'title': 'Unit 5: Natural Wonders of Viet Nam', 'status': _statusForUnit(5, 'locked')},
      {'badge': '6', 'title': 'Unit 6: Our Tet Holiday', 'status': _statusForUnit(6, 'locked')},
      {
        'badge': 'R2',
        'title': 'Review 2 • Lộ trình bổ trợ Unit 4 - 6',
        'subtitle': 'CỘT MỐC LỘ TRÌNH SỐ 2',
        'status': 'review',
        'units': const [4, 5, 6],
        'reviewNum': 2,
        'milestoneKey': 'MILESTONE_4_6',
        'lockHint': 'Hoàn thành Unit 4 - 6 & làm bài Review 2 để mở khóa',
      },
      {'badge': '7', 'title': 'Unit 7: Television', 'status': _statusForUnit(7, 'locked')},
      {'badge': '8', 'title': 'Unit 8: Sports and Games', 'status': _statusForUnit(8, 'locked')},
      {'badge': '9', 'title': 'Unit 9: Cities of the World', 'status': _statusForUnit(9, 'locked')},
      {
        'badge': 'R3',
        'title': 'Review 3 • Lộ trình bổ trợ Unit 7 - 9',
        'subtitle': 'CỘT MỐC LỘ TRÌNH SỐ 3',
        'status': 'review',
        'units': const [7, 8, 9],
        'reviewNum': 3,
        'milestoneKey': 'MILESTONE_7_9',
        'lockHint': 'Hoàn thành Unit 7 - 9 & làm bài Review 3 để mở khóa',
      },
      {'badge': '10', 'title': 'Unit 10: Our Houses in the Future', 'status': _statusForUnit(10, 'locked')},
      {'badge': '11', 'title': 'Unit 11: Our Greener World', 'status': _statusForUnit(11, 'locked')},
      {'badge': '12', 'title': 'Unit 12: Robots', 'status': _statusForUnit(12, 'locked')},
      {
        'badge': 'R4',
        'title': 'Review 4 • Lộ trình bổ trợ Unit 10 - 12',
        'subtitle': 'CỘT MỐC LỘ TRÌNH SỐ 4',
        'status': 'review',
        'units': const [10, 11, 12],
        'reviewNum': 4,
        'milestoneKey': 'MILESTONE_10_12',
        'lockHint': 'Hoàn thành Unit 10 - 12 & làm bài Review 4 để mở khóa',
      },
      {
        'badge': '★',
        'title': 'Lộ trình tổng kết (12 Unit)',
        'subtitle': 'TỔNG KẾT TOÀN NĂM HỌC LỚP 6',
        'status': 'final',
        'units': const [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        'reviewNum': 0,
        'milestoneKey': 'FINAL',
        'lockHint': 'Hoàn thành cả 12 Unit & các bài Review để mở khóa',
      },
    ];

    final colors = AppThemeColors.of(context);
    final totalAi = (_summary?['totalItems'] as num?)?.toInt() ?? _aiRoadmaps.length;
    final inProgressAi = (_summary?['inProgressCount'] as num?)?.toInt() ??
        _aiRoadmaps.where((r) => r['status'] != 'COMPLETED').length;
    final completedAi = (_summary?['completedCount'] as num?)?.toInt() ??
        _aiRoadmaps.where((r) => r['status'] == 'COMPLETED').length;
    final avgMastery = (_summary?['averageMasteryScore'] as num?)?.toDouble() ?? 0;

    return RefreshIndicator(
      onRefresh: _loadRoadmapData,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 115),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // 1. Phần Lộ trình AI cá nhân hóa từ /api/roadmap/me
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
                  const Row(
                    children: [
                      Icon(Icons.auto_awesome_rounded, color: Colors.white, size: 19),
                      SizedBox(width: 8),
                      Text(
                        'Lộ trình bổ trợ AI cá nhân hóa',
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Colors.white),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (_isLoading)
                    const Text(
                      'Đang đồng bộ lộ trình từ hệ thống...',
                      style: TextStyle(fontSize: 12.5, color: Colors.white70),
                    )
                  else if (totalAi == 0)
                    const Text(
                      'Chưa có lộ trình bổ trợ riêng. Sau khi em làm bài kiểm tra cột mốc, AI sẽ tự động phân tích điểm yếu và tạo lộ trình tại đây.',
                      style: TextStyle(fontSize: 12.5, color: Colors.white, height: 1.4),
                    )
                  else
                    Row(
                      children: [
                        _buildSummaryChip('Đang ôn', '$inProgressAi'),
                        const SizedBox(width: 8),
                        _buildSummaryChip('Đã xong', '$completedAi'),
                        const SizedBox(width: 8),
                        _buildSummaryChip('Thành thạo TB', '${avgMastery.toStringAsFixed(0)}%'),
                      ],
                    ),
                ],
              ),
            ),

            if (_aiRoadmaps.isNotEmpty) ...[
              const SizedBox(height: 12),
              for (final item in _aiRoadmaps) ...[
                Builder(
                  builder: (_) {
                    final isDone = item['status'] == 'COMPLETED';
                    final priority = (item['priorityLevel'] as num?)?.toInt() ?? 2;
                    final mastery = (item['masteryScore'] as num?)?.toDouble() ?? 0;
                    final playlist = item['recommendationPlaylist'] is List
                        ? item['recommendationPlaylist'] as List
                        : [];

                    return GestureDetector(
                      onTap: () => _openAiRoadmapItem(context, item),
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: isDone
                              ? (colors.isDark ? const Color(0xFF064E3B).withValues(alpha: 0.35) : const Color(0xFFF0FDF8))
                              : colors.card,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(
                            color: isDone
                                ? (colors.isDark ? const Color(0xFF10B981).withValues(alpha: 0.5) : const Color(0xFF6EE7B7))
                                : (priority == 1 ? const Color(0xFFFCA5A5) : colors.border),
                          ),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 42,
                              height: 42,
                              decoration: BoxDecoration(
                                color: isDone
                                    ? _completedGreen
                                    : (priority == 1
                                        ? const Color(0xFFDC2626).withValues(alpha: 0.12)
                                        : _primaryBlue.withValues(alpha: 0.1)),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Icon(
                                isDone ? Icons.check_rounded : Icons.psychology_rounded,
                                color: isDone
                                    ? Colors.white
                                    : (priority == 1 ? const Color(0xFFDC2626) : _primaryBlue),
                                size: 22,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    item['kcName']?.toString() ?? 'Kiến thức cần ôn',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w900,
                                      color: colors.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    '${item['kcCategory'] ?? ''} • Thành thạo ${mastery.toStringAsFixed(0)}% • ${playlist.length} chặng',
                                    style: TextStyle(fontSize: 12, color: colors.textSecondary),
                                  ),
                                ],
                              ),
                            ),
                            Icon(Icons.chevron_right_rounded, color: colors.textSecondary),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ],
            ],

            const SizedBox(height: 14),
            Text(
              'Lộ trình 12 Unit SGK & Cột mốc Review',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: colors.textPrimary),
            ),
            const SizedBox(height: 8),

            for (int i = 0; i < roadmapItems.length; i++) ...[
              Builder(
                builder: (_) {
                  final item = roadmapItems[i];
                  final isLast = i == roadmapItems.length - 1;
                  final status = item['status'].toString();
                  final isReview = status == 'review';
                  final isFinal = status == 'final';
                  final isDone = status == 'done';
                  final isCurrent = status == 'current';

                  final bool isMilestone = isReview || isFinal;
                  final bool isClickableMilestone = isMilestone &&
                      _isMilestoneUnlocked(
                        item['badge'].toString(),
                        List<int>.from(item['units'] as List),
                        item['reviewNum'] as int,
                        item['milestoneKey'].toString(),
                      );

                  Color circleBg = colors.card;
                  Color circleBorder = colors.border;
                  Color circleText = colors.textSecondary;

                  if (isDone) {
                    circleBg = colors.isDark ? const Color(0xFF064E3B).withValues(alpha: 0.5) : const Color(0xFFECFDF5);
                    circleBorder = _completedGreen;
                    circleText = colors.isDark ? const Color(0xFF34D399) : _completedGreen;
                  } else if (isCurrent) {
                    circleBg = colors.isDark ? const Color(0xFF1E3A8A).withValues(alpha: 0.5) : const Color(0xFFEFF6FF);
                    circleBorder = _primaryBlue;
                    circleText = colors.isDark ? const Color(0xFF60A5FA) : _primaryBlue;
                  } else if (isMilestone && !isClickableMilestone) {
                    circleBg = colors.subCard;
                    circleBorder = colors.border;
                    circleText = colors.textMuted;
                  }

                  return IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        SizedBox(
                          width: 38,
                          child: Column(
                            children: [
                              Expanded(
                                child: Container(
                                  width: 2,
                                  color: i == 0
                                      ? Colors.transparent
                                      : (isDone || isCurrent
                                          ? _completedGreen.withValues(alpha: 0.4)
                                          : const Color(0xFFE2E8F0)),
                                ),
                              ),
                              Container(
                                width: 34,
                                height: 34,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  gradient: isClickableMilestone
                                      ? const LinearGradient(colors: [_primaryBlue, _gradientCyan])
                                      : null,
                                  color: isClickableMilestone ? null : circleBg,
                                  border: isClickableMilestone
                                      ? null
                                      : Border.all(color: circleBorder, width: 1.6),
                                ),
                                child: Center(
                                  child: Text(
                                    item['badge'].toString(),
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w900,
                                      color: isClickableMilestone ? Colors.white : circleText,
                                    ),
                                  ),
                                ),
                              ),
                              Expanded(
                                child: Container(
                                  width: 2,
                                  color: isLast
                                      ? Colors.transparent
                                      : (isDone
                                          ? _completedGreen.withValues(alpha: 0.4)
                                          : const Color(0xFFE2E8F0)),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6),
                            child: GestureDetector(
                              onTap: isClickableMilestone
                                  ? () => _openMilestoneAiRoadmap(context, item)
                                  : null,
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
                                decoration: BoxDecoration(
                                  gradient: isClickableMilestone
                                      ? const LinearGradient(
                                          colors: [_primaryBlue, _gradientCyan],
                                          begin: Alignment.centerLeft,
                                          end: Alignment.centerRight,
                                        )
                                      : null,
                                  color: isClickableMilestone
                                      ? null
                                      : (isMilestone ? colors.subCard : colors.card),
                                  borderRadius: BorderRadius.circular(18),
                                  border: isClickableMilestone
                                      ? null
                                      : Border.all(
                                          color: isCurrent ? _primaryBlue : colors.border,
                                          width: isCurrent ? 1.4 : 1.0,
                                        ),
                                ),
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            item['title'].toString(),
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontSize: 13.5,
                                              fontWeight: FontWeight.w900,
                                              color: isClickableMilestone
                                                  ? Colors.white
                                                  : (isMilestone ? colors.textSecondary : colors.textPrimary),
                                            ),
                                          ),
                                          if (isMilestone && !isClickableMilestone) ...[
                                            const SizedBox(height: 3),
                                            Text(
                                              item['lockHint'].toString(),
                                              style: const TextStyle(
                                                fontSize: 11.5,
                                                color: Color(0xFF94A3B8),
                                              ),
                                            ),
                                          ],
                                        ],
                                      ),
                                    ),
                                    if (isClickableMilestone) ...[
                                      const SizedBox(width: 8),
                                      const Icon(
                                        Icons.arrow_forward_ios_rounded,
                                        size: 15,
                                        color: Colors.white,
                                      ),
                                    ] else if (isMilestone) ...[
                                      const SizedBox(width: 8),
                                      const Icon(
                                        Icons.lock_outline_rounded,
                                        size: 16,
                                        color: Color(0xFF94A3B8),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ),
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
    );
  }

  Widget _buildSummaryChip(String label, String value) {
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
            Text(
              value,
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Colors.white),
            ),
            Text(
              label,
              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.white70),
            ),
          ],
        ),
      ),
    );
  }
}
