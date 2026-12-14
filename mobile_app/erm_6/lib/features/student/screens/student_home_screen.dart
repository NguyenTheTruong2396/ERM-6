import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/realtime_service.dart';
import '../services/analytics_service.dart';
import '../services/lesson_service.dart';
import 'exam/exam_history_screen.dart';
import 'knowledge_analytics_screen.dart';
import 'lesson/unit_detail_screen.dart';
import 'sgk_book_reader_screen.dart';

class StudentHomeScreen extends StatefulWidget {
  final String studentName;
  final bool isSchoolStudent;
  final ValueChanged<int> onSelectVolume;

  const StudentHomeScreen({
    super.key,
    required this.studentName,
    required this.isSchoolStudent,
    required this.onSelectVolume,
  });

  @override
  State<StudentHomeScreen> createState() => _StudentHomeScreenState();
}

class _StudentHomeScreenState extends State<StudentHomeScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  late final PageController _bookPageController;
  double _currentPage = 0.0;

  int _currentUnitId = 1;
  int _currentUnitNumber = 1;
  String _currentUnitTitle = 'Unit 1: My New School';
  String _currentUnitSubtitle = 'Chương trình Tiếng Anh 6 • Sẵn sàng học';
  int _currentPercent = 0;

  int _completedLessons = 0;
  int _totalLessons = 0;
  double _averageScore = 0;
  int _totalExamsTaken = 0;

  Map<int, double> _unitProgressMap = {};
  Map<int, int> _unitIdByNumber = {};
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _bookPageController = PageController(viewportFraction: 0.64);
    _bookPageController.addListener(() {
      if (_bookPageController.hasClients) {
        setState(() {
          _currentPage = _bookPageController.page ?? 0.0;
        });
      }
    });
    _loadCurrentUnit();
    _unsubRealtime = RealtimeService.subscribe(
      ['lessons', 'tests', 'analytics', 'classes', 'users'],
      _loadCurrentUnit,
    );
  }

  Future<void> _loadCurrentUnit() async {
    final results = await Future.wait([
      LessonService.getUnits(),
      StudentAnalyticsService.getMyKnowledge(),
    ]);
    if (!mounted) return;

    final res = results[0];
    final analyticsRes = results[1];

    if (analyticsRes['success'] == true && analyticsRes['data'] is Map<String, dynamic>) {
      final summary = analyticsRes['data']['summary'];
      if (summary is Map<String, dynamic>) {
        setState(() {
          _completedLessons = (summary['completedLessons'] as num?)?.toInt() ?? _completedLessons;
          _totalLessons = (summary['totalLessons'] as num?)?.toInt() ?? _totalLessons;
          _averageScore = (summary['averageScore'] as num?)?.toDouble() ?? _averageScore;
          _totalExamsTaken = (summary['totalExamsTaken'] as num?)?.toInt() ?? _totalExamsTaken;
        });
      }
    }

    if (res['success'] == true && res['data'] is List) {
      final units = (res['data'] as List).whereType().toList();

      final progressMap = <int, double>{};
      final idMap = <int, int>{};

      for (final u in units) {
        final uNum = u['unitNumber'];
        final id = u['id'];
        if (uNum is int && id is int) {
          idMap[uNum] = id;
          final total = (u['totalLessons'] as num?)?.toInt() ?? 0;
          final done = (u['completedLessons'] as num?)?.toInt() ?? 0;
          progressMap[uNum] = total > 0 ? (done / total).clamp(0.0, 1.0) : 0.0;
        }
      }

      // Tìm Unit thật (unitNumber != null) chưa hoàn thành hết bài
      final inProgress = units.firstWhere(
            (u) {
          final uNum = u['unitNumber'];
          final total = (u['totalLessons'] as num?)?.toInt() ?? 0;
          final done = (u['completedLessons'] as num?)?.toInt() ?? 0;
          return uNum != null && (total == 0 || done < total);
        },
        orElse: () => units.isNotEmpty ? units.first : <String, dynamic>{},
      );

      if (inProgress.isNotEmpty) {
        final total = (inProgress['totalLessons'] as num?)?.toInt() ?? 0;
        final done = (inProgress['completedLessons'] as num?)?.toInt() ?? 0;
        final percent = total > 0 ? ((done / total) * 100).round() : 0;

        setState(() {
          _unitProgressMap = progressMap;
          _unitIdByNumber = idMap;
          _currentUnitId = (inProgress['id'] as num?)?.toInt() ?? 1;
          _currentUnitNumber = (inProgress['unitNumber'] as num?)?.toInt() ?? 1;
          _currentUnitTitle = inProgress['title']?.toString() ?? 'Unit 1: My New School';
          _currentUnitSubtitle = 'Đã hoàn thành $done / $total bài học';
          _currentPercent = percent;
        });
      }
    }
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    _bookPageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    const books = [
      {
        'volume': 1,
        'title': 'Tiếng Anh 6 - Tập 1',
        'unitRange': 'Unit 1 - Unit 6 • Học kỳ I',
        'imagePath': 'assets/images/BiaSGK6_1.jpg',
        'accentColor': _primaryBlue,
      },
      {
        'volume': 2,
        'title': 'Tiếng Anh 6 - Tập 2',
        'unitRange': 'Unit 7 - Unit 12 • Học kỳ II',
        'imagePath': 'assets/images/BiaSGK6_2.jpg',
        'accentColor': Color(0xFF0284C7),
      },
    ];

    final currentVolume = _currentUnitNumber <= 6 ? 1 : 2;

    return RefreshIndicator(
      onRefresh: _loadCurrentUnit,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(0, 20, 0, 100),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // 1. Thẻ học tiếp bài đang dở
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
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
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.2),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            'ĐANG HỌC DỞ • TẬP $currentVolume',
                            style: const TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: Colors.white,
                            ),
                          ),
                        ),
                        Text(
                          '$_currentPercent% hoàn thành',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Colors.white),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text(
                      _currentUnitTitle,
                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: Colors.white),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      _currentUnitSubtitle,
                      style: const TextStyle(fontSize: 12.5, color: Colors.white70),
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: () async {
                          await Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => UnitDetailScreen(
                                unitId: _currentUnitId,
                                unitNumber: _currentUnitNumber,
                                unitTitle: _currentUnitTitle,
                              ),
                            ),
                          );
                          _loadCurrentUnit();
                        },
                        icon: const Icon(Icons.play_arrow_rounded, size: 20),
                        label: const Text(
                          'Tiếp tục học bài này',
                          style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.white,
                          foregroundColor: _primaryBlue,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                          elevation: 0,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),

            // 2. Kệ sách giáo khoa 3D tương tác kéo qua kéo lại
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Sách giáo khoa Tiếng Anh 6',
                    style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                  ),
                  Row(
                    children: [
                      Icon(Icons.swipe_rounded, size: 15, color: colors.textSecondary),
                      const SizedBox(width: 4),
                      Text(
                        'Kéo chọn tập',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: colors.textSecondary),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            SizedBox(
              height: 365,
              child: PageView.builder(
                controller: _bookPageController,
                itemCount: books.length,
                itemBuilder: (context, index) {
                  final book = books[index];
                  final double delta = index - _currentPage;
                  final double absDelta = delta.abs().clamp(0.0, 1.0);
                  final double scale = 1.0 - (absDelta * 0.12);
                  final double angleY = delta * 0.38;

                  final matrix = Matrix4.identity()
                    ..setEntry(3, 2, 0.0014)
                    ..rotateY(angleY)
                    ..scale(scale, scale, 1.0);

                  return Transform(
                    alignment: Alignment.center,
                    transform: matrix,
                    child: _build3DBookItem(
                      volume: book['volume'] as int,
                      title: book['title'] as String,
                      unitRange: book['unitRange'] as String,
                      imagePath: book['imagePath'] as String,
                      accentColor: book['accentColor'] as Color,
                      isFocused: absDelta < 0.35,
                      onTap: () async {
                        if (absDelta < 0.35) {
                          await Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => SgkBookReaderScreen(
                                volume: book['volume'] as int,
                                initialPage: 0,
                                unitProgressMap: _unitProgressMap,
                                unitIdByNumber: _unitIdByNumber,
                              ),
                            ),
                          );
                          _loadCurrentUnit();
                        } else {
                          _bookPageController.animateToPage(
                            index,
                            duration: const Duration(milliseconds: 350),
                            curve: Curves.easeOutCubic,
                          );
                        }
                      },
                    ),
                  );
                },
              ),
            ),

            // Dấu chấm chỉ báo trang sách đang chọn
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(books.length, (i) {
                final isSelected = (_currentPage.round() == i);
                return AnimatedContainer(
                  duration: const Duration(milliseconds: 250),
                  margin: const EdgeInsets.symmetric(horizontal: 4),
                  width: isSelected ? 22 : 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: isSelected ? _primaryBlue : const Color(0xFFCBD5E1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                );
              }),
            ),
            const SizedBox(height: 24),

            // 3. Góc học tập
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Góc học tập của em',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: colors.textPrimary),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: GestureDetector(
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(builder: (_) => const KnowledgeAnalyticsScreen()),
                            );
                          },
                          child: _buildMiniStatCard(
                            icon: Icons.style_rounded,
                            color: const Color(0xFF1D54E8),
                            bgColor: const Color(0xFFEFF6FF),
                            value: _totalLessons > 0 ? '$_completedLessons/$_totalLessons bài' : '--',
                            label: 'Tiến độ bài học',
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: GestureDetector(
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(builder: (_) => const ExamHistoryScreen()),
                            );
                          },
                          child: _buildMiniStatCard(
                            icon: Icons.check_circle_rounded,
                            color: const Color(0xFF059669),
                            bgColor: const Color(0xFFECFDF5),
                            value: _totalExamsTaken > 0
                                ? '${_averageScore.toStringAsFixed(1)} đ'
                                : 'Chưa thi',
                            label: _totalExamsTaken > 0
                                ? 'TB $_totalExamsTaken bài kiểm tra'
                                : 'Điểm kiểm tra TB',
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _build3DBookItem({
    required int volume,
    required String title,
    required String unitRange,
    required String imagePath,
    required Color accentColor,
    required bool isFocused,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        child: Column(
          children: [
            Expanded(
              child: Center(
                child: AspectRatio(
                  aspectRatio: 0.72,
                  child: Container(
                    decoration: BoxDecoration(
                      borderRadius: const BorderRadius.only(
                        topLeft: Radius.circular(6),
                        bottomLeft: Radius.circular(6),
                        topRight: Radius.circular(16),
                        bottomRight: Radius.circular(16),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: isFocused
                              ? accentColor.withValues(alpha: 0.28)
                              : Colors.black.withValues(alpha: 0.12),
                          blurRadius: isFocused ? 20 : 10,
                          offset: const Offset(6, 10),
                        ),
                      ],
                    ),
                    child: Stack(
                      children: [
                        Positioned(
                          top: 4,
                          bottom: 4,
                          right: 0,
                          left: 10,
                          child: Container(
                            decoration: BoxDecoration(
                              color: const Color(0xFFF1F5F9),
                              borderRadius: const BorderRadius.only(
                                topRight: Radius.circular(14),
                                bottomRight: Radius.circular(14),
                              ),
                              border: Border.all(color: const Color(0xFFCBD5E1), width: 1),
                            ),
                          ),
                        ),
                        Positioned(
                          top: 0,
                          bottom: 0,
                          left: 0,
                          right: 6,
                          child: ClipRRect(
                            borderRadius: const BorderRadius.only(
                              topLeft: Radius.circular(6),
                              bottomLeft: Radius.circular(6),
                              topRight: Radius.circular(14),
                              bottomRight: Radius.circular(14),
                            ),
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                Image.asset(
                                  imagePath,
                                  fit: BoxFit.fill,
                                ),
                                Positioned(
                                  top: 0,
                                  bottom: 0,
                                  left: 0,
                                  width: 14,
                                  child: Container(
                                    decoration: BoxDecoration(
                                      gradient: LinearGradient(
                                        colors: [
                                          Colors.black.withValues(alpha: 0.35),
                                          Colors.white.withValues(alpha: 0.25),
                                          Colors.transparent,
                                        ],
                                        stops: const [0.0, 0.45, 1.0],
                                      ),
                                    ),
                                  ),
                                ),
                                Positioned(
                                  top: 10,
                                  right: 10,
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                    decoration: BoxDecoration(
                                      color: accentColor,
                                      borderRadius: BorderRadius.circular(8),
                                      boxShadow: [
                                        BoxShadow(
                                          color: Colors.black.withValues(alpha: 0.2),
                                          blurRadius: 4,
                                        ),
                                      ],
                                    ),
                                    child: Text(
                                      'TẬP $volume',
                                      style: const TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w900,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              title,
              style: TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w900,
                color: AppThemeColors.of(context).textPrimary,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              unitRange,
              style: TextStyle(
                fontSize: 11.5,
                color: AppThemeColors.of(context).textSecondary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMiniStatCard({
    required IconData icon,
    required Color color,
    required Color bgColor,
    required String value,
    required String label,
  }) {
    final colors = AppThemeColors.of(context);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: colors.card,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: colors.border),
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: colors.isDark ? color.withValues(alpha: 0.15) : bgColor,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color, size: 22),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: colors.textPrimary),
                ),
                const SizedBox(height: 2),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 11, color: colors.textSecondary, fontWeight: FontWeight.w600),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}