import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/realtime_service.dart';
import '../services/lesson_service.dart';
import '../services/test_service.dart';
import '../widgets/unit_card_widget.dart';
import 'lesson/unit_detail_screen.dart';
import 'sgk_book_reader_screen.dart';

class StudentSgkScreen extends StatefulWidget {
  final int selectedVolume; // 1 hoặc 2
  final ValueChanged<int> onVolumeChanged;

  const StudentSgkScreen({
    super.key,
    required this.selectedVolume,
    required this.onVolumeChanged,
  });

  @override
  State<StudentSgkScreen> createState() => _StudentSgkScreenState();
}

class _StudentSgkScreenState extends State<StudentSgkScreen> {
  static const Color _vol1Primary = Color(0xFF1D54E8);
  static const Color _vol1GradientEnd = Color(0xFF02A9D8);
  static const Color _vol2Primary = Color(0xFF7E22CE);
  static const Color _vol2GradientEnd = Color(0xFFC048E8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  late final PageController _pageController;
  bool _isLoading = true;
  List _dbUnits = [];
  Map<String, bool> _milestoneUnlocked = {};
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _pageController = PageController(initialPage: widget.selectedVolume - 1);
    _loadData();
    _unsubRealtime = RealtimeService.subscribe(
      ['lessons', 'tests', 'analytics', 'classes'],
      _loadData,
    );
  }

  Future<void> _loadData() async {
    final results = await Future.wait([
      LessonService.getUnits(),
      StudentTestService.getMilestones(),
    ]);

    if (!mounted) return;

    final unitRes = results[0];
    final milestoneRes = results[1];

    List? parsedUnits;
    if (unitRes['success'] == true && unitRes['data'] is List) {
      parsedUnits = [];
      for (final item in unitRes['data'] as List) {
        if (item is Map<String, dynamic>) {
          parsedUnits.add(item);
        }
      }
    }

    Map<String, bool>? unlockedMap;
    if (milestoneRes['success'] == true && milestoneRes['data'] is List) {
      unlockedMap = {};
      for (final m in milestoneRes['data'] as List) {
        if (m is Map<String, dynamic> && m['code'] != null) {
          unlockedMap[m['code'].toString()] = m['isUnlocked'] == true;
        }
      }
    }

    setState(() {
      if (parsedUnits != null) _dbUnits = parsedUnits;
      if (unlockedMap != null) _milestoneUnlocked = unlockedMap;
      _isLoading = false;
    });
  }

  @override
  void didUpdateWidget(covariant StudentSgkScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selectedVolume != widget.selectedVolume && _pageController.hasClients) {
      final targetPage = widget.selectedVolume - 1;
      if (_pageController.page?.round() != targetPage) {
        _pageController.animateToPage(
          targetPage,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOutCubic,
        );
      }
    }
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    _pageController.dispose();
    super.dispose();
  }

  Map<int, double> _buildProgressByUnitNumber() {
    final map = <int, double>{};
    for (final u in _dbUnits) {
      final uNum = u['unitNumber'];
      if (uNum is int) {
        final total = (u['totalLessons'] as num?)?.toInt() ?? 0;
        final done = (u['completedLessons'] as num?)?.toInt() ?? 0;
        map[uNum] = total > 0 ? (done / total).clamp(0.0, 1.0) : 0.0;
      }
    }
    return map;
  }

  Map<int, int> _buildIdByUnitNumber() {
    final map = <int, int>{};
    for (final u in _dbUnits) {
      final uNum = u['unitNumber'];
      final id = u['id'];
      if (uNum is int && id is int) {
        map[uNum] = id;
      }
    }
    return map;
  }

  String _pageRangeForUnit(int? unitNumber, int dbId) {
    const unitPages = {
      1: 'Trang 6 - 15',
      2: 'Trang 16 - 25',
      3: 'Trang 26 - 35',
      4: 'Trang 38 - 47',
      5: 'Trang 48 - 57',
      6: 'Trang 58 - 67',
      7: 'Trang 6 - 15',
      8: 'Trang 16 - 25',
      9: 'Trang 26 - 35',
      10: 'Trang 38 - 47',
      11: 'Trang 48 - 57',
      12: 'Trang 58 - 67',
    };
    if (unitNumber != null && unitPages.containsKey(unitNumber)) {
      return unitPages[unitNumber]!;
    }
    if (dbId == 4) return 'Trang 36 - 37 • Yêu cầu hoàn thành Unit 1 - 3';
    if (dbId == 8) return 'Trang 68 - 69 • Yêu cầu hoàn thành Unit 4 - 6';
    if (dbId == 12) return 'Trang 36 - 37 • Yêu cầu hoàn thành Unit 7 - 9';
    if (dbId == 16) return 'Trang 68 - 69 • Yêu cầu hoàn thành Unit 10 - 12';
    return 'Chương trình Tiếng Anh 6';
  }

  String? _milestoneCodeForReviewId(int dbId) {
    if (dbId == 4) return 'MILESTONE_1_3';
    if (dbId == 8) return 'MILESTONE_4_6';
    if (dbId == 12) return 'MILESTONE_7_9';
    if (dbId == 16) return 'MILESTONE_10_12';
    return null;
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    // Tập 1: id 1..8 (Unit 1..6 + Review 1, 2) | Tập 2: id 9..16 (Unit 7..12 + Review 3, 4)
    final vol1Units = _dbUnits.where((u) => ((u['id'] as num?)?.toInt() ?? 0) <= 8).toList();
    final vol2Units = _dbUnits.where((u) => ((u['id'] as num?)?.toInt() ?? 0) >= 9).toList();

    return PageView(
      controller: _pageController,
      onPageChanged: (pageIndex) => widget.onVolumeChanged(pageIndex + 1),
      children: [
        _buildVolumePage(
          context: context,
          volume: 1,
          title: 'Tiếng Anh 6 - Tập 1',
          coverImage: 'assets/images/BiaSGK6_1.jpg',
          units: vol1Units,
          accentColor: _vol1Primary,
          gradientEndColor: _vol1GradientEnd,
        ),
        _buildVolumePage(
          context: context,
          volume: 2,
          title: 'Tiếng Anh 6 - Tập 2',
          coverImage: 'assets/images/BiaSGK6_2.jpg',
          units: vol2Units,
          accentColor: _vol2Primary,
          gradientEndColor: _vol2GradientEnd,
        ),
      ],
    );
  }

  Widget _buildReviewCard({
    required BuildContext context,
    required int unitId,
    required int reviewNum,
    required String title,
    required String subtitle,
    required String? milestoneCode,
    required bool isUnlocked,
    required Color accentColor,
  }) {
    final colors = AppThemeColors.of(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      decoration: BoxDecoration(
        color: isUnlocked ? accentColor.withValues(alpha: colors.isDark ? 0.14 : 0.06) : colors.subCard,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isUnlocked ? accentColor.withValues(alpha: 0.45) : colors.border,
          width: isUnlocked ? 1.4 : 1.0,
        ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: () async {
          if (!isUnlocked) {
            ScaffoldMessenger.of(context).hideCurrentSnackBar();
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: const Text(
                  'Em cần hoàn thành đủ 3 Unit phía trên để mở khóa bài Review & Kiểm tra định kỳ!',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                backgroundColor: const Color(0xFF334155),
                behavior: SnackBarBehavior.floating,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
            );
            return;
          }
          await Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => UnitDetailScreen(
                unitId: unitId,
                unitNumber: reviewNum,
                unitTitle: title,
                milestoneCode: milestoneCode,
              ),
            ),
          );
          _loadData();
        },
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: isUnlocked ? accentColor : colors.border,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(
                  isUnlocked ? Icons.assignment_turned_in_rounded : Icons.lock_rounded,
                  color: isUnlocked ? Colors.white : colors.textSecondary,
                  size: 22,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w900,
                        color: isUnlocked ? colors.textPrimary : colors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: isUnlocked ? accentColor : colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                isUnlocked ? Icons.chevron_right_rounded : Icons.lock_outline_rounded,
                color: isUnlocked ? accentColor : colors.textSecondary,
                size: 20,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildVolumePage({
    required BuildContext context,
    required int volume,
    required String title,
    required String coverImage,
    required List units,
    required Color accentColor,
    required Color gradientEndColor,
  }) {
    final colors = AppThemeColors.of(context);
    final progressMap = _buildProgressByUnitNumber();
    final idMap = _buildIdByUnitNumber();

    return RefreshIndicator(
      onRefresh: _loadData,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 115),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            GestureDetector(
              onTap: () async {
                await Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => SgkBookReaderScreen(
                      volume: volume,
                      initialPage: 0,
                      unitProgressMap: progressMap,
                      unitIdByNumber: idMap,
                    ),
                  ),
                );
                _loadData();
              },
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: colors.card,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: accentColor.withValues(alpha: 0.25)),
                  boxShadow: [
                    BoxShadow(
                      color: accentColor.withValues(alpha: 0.08),
                      blurRadius: 14,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    SizedBox(
                      width: 66,
                      child: AspectRatio(
                        aspectRatio: 0.72,
                        child: Stack(
                          children: [
                            Positioned(
                              top: 3,
                              bottom: 3,
                              right: 0,
                              left: 6,
                              child: Container(
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF1F5F9),
                                  borderRadius: const BorderRadius.only(
                                    topRight: Radius.circular(8),
                                    bottomRight: Radius.circular(8),
                                  ),
                                  border: Border.all(color: const Color(0xFFCBD5E1)),
                                ),
                              ),
                            ),
                            Positioned(
                              top: 0,
                              bottom: 0,
                              left: 0,
                              right: 4,
                              child: ClipRRect(
                                borderRadius: const BorderRadius.only(
                                  topLeft: Radius.circular(4),
                                  bottomLeft: Radius.circular(4),
                                  topRight: Radius.circular(8),
                                  bottomRight: Radius.circular(8),
                                ),
                                child: Image.asset(coverImage, fit: BoxFit.fill),
                              ),
                            ),
                          ],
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
                            style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              Icon(Icons.auto_stories_rounded, size: 15, color: accentColor),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  'Chạm để mở đọc toàn bộ sách (72 trang)',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: accentColor,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, color: accentColor),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 20),
            Text(
              'Danh sách bài học Tập $volume (6 Unit & 2 Review)',
              style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
            ),
            const SizedBox(height: 12),
            if (units.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 24),
                child: Text(
                  'Chưa tải được danh sách bài học. Kéo xuống để thử lại.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: colors.textSecondary, fontWeight: FontWeight.w600),
                ),
              ),
            for (final u in units) ...[
              Builder(
                builder: (_) {
                  final dbId = (u['id'] as num).toInt();
                  final unitNumber = u['unitNumber'] as int?;
                  final unitTitle = u['title']?.toString() ?? 'Unit';
                  final totalLessons = (u['totalLessons'] as num?)?.toInt() ?? 0;
                  final completedLessons = (u['completedLessons'] as num?)?.toInt() ?? 0;
                  final isReview = unitNumber == null ||
                      unitNumber > 12 ||
                      unitTitle.toLowerCase().startsWith('review');

                  if (isReview) {
                    final mCode = _milestoneCodeForReviewId(dbId);
                    final unlocked = mCode != null && (_milestoneUnlocked[mCode] == true);
                    return _buildReviewCard(
                      context: context,
                      unitId: dbId,
                      reviewNum: 100 + (dbId ~/ 4),
                      title: unitTitle,
                      subtitle: _pageRangeForUnit(null, dbId),
                      milestoneCode: mCode,
                      isUnlocked: unlocked,
                      accentColor: accentColor,
                    );
                  }

                  final progress = totalLessons > 0 ? (completedLessons / totalLessons).clamp(0.0, 1.0) : 0.0;
                  final pageText = _pageRangeForUnit(unitNumber, dbId);
                  return UnitCardWidget(
                    unitNumber: unitNumber,
                    title: unitTitle,
                    subtitle: '$pageText • Hoàn thành $completedLessons/$totalLessons bài',
                    progress: progress,
                    accentColor: accentColor,
                    gradientEndColor: gradientEndColor,
                    onTap: () async {
                      await Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => UnitDetailScreen(
                            unitId: dbId,
                            unitNumber: unitNumber,
                            unitTitle: unitTitle,
                          ),
                        ),
                      );
                      _loadData();
                    },
                  );
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}