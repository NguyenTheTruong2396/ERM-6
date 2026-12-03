import 'package:flutter/material.dart';
import 'lesson/unit_detail_screen.dart';

class SgkBookReaderScreen extends StatefulWidget {
  final int volume; // 1 hoặc 2
  final int initialPage;
  final Map<int, double>? unitProgressMap; // Tiến độ thật theo unitNumber (1..12)
  final Map<int, int>? unitIdByNumber; // Map unitNumber -> unit.id trong DB

  const SgkBookReaderScreen({
    super.key,
    required this.volume,
    this.initialPage = 0,
    this.unitProgressMap,
    this.unitIdByNumber,
  });

  @override
  State<SgkBookReaderScreen> createState() => _SgkBookReaderScreenState();
}

class _SgkBookReaderScreenState extends State<SgkBookReaderScreen> {
  static const Color _vol1Primary = Color(0xFF1D54E8);
  static const Color _vol1Gradient = Color(0xFF02A9D8);
  static const Color _vol2Primary = Color(0xFF7E22CE);
  static const Color _vol2Gradient = Color(0xFFC048E8);

  late final PageController _pageController;
  late int _currentPage;

  @override
  void initState() {
    super.initState();
    _currentPage = widget.initialPage;
    _pageController = PageController(initialPage: widget.initialPage);
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  double _progressOf(int unitNum) => widget.unitProgressMap?[unitNum] ?? 0.0;

  bool _areUnitsCompleted(List<int> nums) {
    return nums.every((n) => _progressOf(n) >= 1.0);
  }

  /// Xác định Unit hoặc Review theo số trang của cả Tập 1 & Tập 2
  Map<String, dynamic>? _getLessonForPage(int page) {
    if (widget.volume == 1) {
      if (page >= 6 && page <= 15) {
        return {'unitId': widget.unitIdByNumber?[1] ?? 1, 'unitNumber': 1, 'title': 'Unit 1: My New School', 'pageRange': 'Trang 6 - 15', 'isReview': false, 'isUnlocked': true};
      }
      if (page >= 16 && page <= 25) {
        return {'unitId': widget.unitIdByNumber?[2] ?? 2, 'unitNumber': 2, 'title': 'Unit 2: My House', 'pageRange': 'Trang 16 - 25', 'isReview': false, 'isUnlocked': true};
      }
      if (page >= 26 && page <= 35) {
        return {'unitId': widget.unitIdByNumber?[3] ?? 3, 'unitNumber': 3, 'title': 'Unit 3: My Friends', 'pageRange': 'Trang 26 - 35', 'isReview': false, 'isUnlocked': true};
      }
      if (page == 36 || page == 37) {
        return {
          'unitId': 4,
          'unitNumber': 101,
          'milestoneCode': 'MILESTONE_1_3',
          'title': 'Review 1 (Units 1 - 2 - 3)',
          'pageRange': 'Trang 36 - 37',
          'isReview': true,
          'isUnlocked': _areUnitsCompleted([1, 2, 3]),
          'lockHint': 'Hoàn thành đủ Unit 1, 2, 3 để mở khóa & kiểm tra lộ trình',
        };
      }
      if (page >= 38 && page <= 47) {
        return {'unitId': widget.unitIdByNumber?[4] ?? 5, 'unitNumber': 4, 'title': 'Unit 4: My Neighbourhood', 'pageRange': 'Trang 38 - 47', 'isReview': false, 'isUnlocked': true};
      }
      if (page >= 48 && page <= 57) {
        return {'unitId': widget.unitIdByNumber?[5] ?? 6, 'unitNumber': 5, 'title': 'Unit 5: Natural Wonders of Viet Nam', 'pageRange': 'Trang 48 - 57', 'isReview': false, 'isUnlocked': true};
      }
      if (page >= 58 && page <= 67) {
        return {'unitId': widget.unitIdByNumber?[6] ?? 7, 'unitNumber': 6, 'title': 'Unit 6: Our Tet Holiday', 'pageRange': 'Trang 58 - 67', 'isReview': false, 'isUnlocked': true};
      }
      if (page == 68 || page == 69) {
        return {
          'unitId': 8,
          'unitNumber': 102,
          'milestoneCode': 'MILESTONE_4_6',
          'title': 'Review 2 (Units 4 - 5 - 6)',
          'pageRange': 'Trang 68 - 69',
          'isReview': true,
          'isUnlocked': _areUnitsCompleted([4, 5, 6]),
          'lockHint': 'Hoàn thành đủ Unit 4, 5, 6 để mở khóa & cập nhật lộ trình',
        };
      }
    } else {
      // Tập 2 (Unit 7 - Unit 12 & Review 3 - 4)
      if (page >= 6 && page <= 15) {
        return {'unitId': widget.unitIdByNumber?[7] ?? 9, 'unitNumber': 7, 'title': 'Unit 7: Television', 'pageRange': 'Trang 6 - 15', 'isReview': false, 'isUnlocked': true};
      }
      if (page >= 16 && page <= 25) {
        return {'unitId': widget.unitIdByNumber?[8] ?? 10, 'unitNumber': 8, 'title': 'Unit 8: Sports and Games', 'pageRange': 'Trang 16 - 25', 'isReview': false, 'isUnlocked': true};
      }
      if (page >= 26 && page <= 35) {
        return {'unitId': widget.unitIdByNumber?[9] ?? 11, 'unitNumber': 9, 'title': 'Unit 9: Cities of the World', 'pageRange': 'Trang 26 - 35', 'isReview': false, 'isUnlocked': true};
      }
      if (page == 36 || page == 37) {
        return {
          'unitId': 12,
          'unitNumber': 103,
          'milestoneCode': 'MILESTONE_7_9',
          'title': 'Review 3 (Units 7 - 8 - 9)',
          'pageRange': 'Trang 36 - 37',
          'isReview': true,
          'isUnlocked': _areUnitsCompleted([7, 8, 9]),
          'lockHint': 'Hoàn thành đủ Unit 7, 8, 9 để mở khóa & kiểm tra lộ trình',
        };
      }
      if (page >= 38 && page <= 47) {
        return {'unitId': widget.unitIdByNumber?[10] ?? 13, 'unitNumber': 10, 'title': 'Unit 10: Our Houses in the Future', 'pageRange': 'Trang 38 - 47', 'isReview': false, 'isUnlocked': true};
      }
      if (page >= 48 && page <= 57) {
        return {'unitId': widget.unitIdByNumber?[11] ?? 14, 'unitNumber': 11, 'title': 'Unit 11: Our Greener World', 'pageRange': 'Trang 48 - 57', 'isReview': false, 'isUnlocked': true};
      }
      if (page >= 58 && page <= 67) {
        return {'unitId': widget.unitIdByNumber?[12] ?? 15, 'unitNumber': 12, 'title': 'Unit 12: Robots', 'pageRange': 'Trang 58 - 67', 'isReview': false, 'isUnlocked': true};
      }
      if (page == 68 || page == 69) {
        return {
          'unitId': 16,
          'unitNumber': 104,
          'milestoneCode': 'MILESTONE_10_12',
          'title': 'Review 4 (Units 10 - 11 - 12)',
          'pageRange': 'Trang 68 - 69',
          'isReview': true,
          'isUnlocked': _areUnitsCompleted([10, 11, 12]),
          'lockHint': 'Hoàn thành đủ Unit 10, 11, 12 để mở khóa & đánh giá cuối năm',
        };
      }
    }
    return null;
  }

  void _handleLessonTap(Map<String, dynamic> info) {
    final bool isUnlocked = info['isUnlocked'] == true;
    if (!isUnlocked) {
      ScaffoldMessenger.of(context).hideCurrentSnackBar();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            info['lockHint']?.toString() ?? 'Em cần hoàn thành 3 Unit trước đó để mở bài Review này!',
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
          backgroundColor: const Color(0xFF334155),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      );
      return;
    }

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => UnitDetailScreen(
          unitId: info['unitId'] as int,
          unitNumber: info['unitNumber'] as int,
          unitTitle: info['title'].toString(),
          milestoneCode: info['milestoneCode']?.toString(),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    const int totalPages = 73; // Từ SGK6_0.jpg đến SGK6_72.jpg cho cả 2 tập
    final lessonInfo = _getLessonForPage(_currentPage);
    final primaryColor = widget.volume == 1 ? _vol1Primary : _vol2Primary;
    final gradientColor = widget.volume == 1 ? _vol1Gradient : _vol2Gradient;

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F172A),
        foregroundColor: Colors.white,
        elevation: 0,
        automaticallyImplyLeading: false,
        titleSpacing: 20,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Tiếng Anh 6 - Tập ${widget.volume}',
              style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900),
            ),
            Text(
              _currentPage == 0
                  ? 'Bìa sách • Vuốt ngang để lật trang'
                  : 'Trang $_currentPage / ${totalPages - 1}',
              style: const TextStyle(fontSize: 11.5, color: Colors.white70),
            ),
          ],
        ),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 8, top: 11, bottom: 11),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Center(
              child: Text(
                _currentPage == 0 ? 'Bìa' : 'Tr. $_currentPage',
                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.only(right: 14),
            child: IconButton(
              tooltip: 'Đóng sách',
              style: IconButton.styleFrom(
                backgroundColor: Colors.white.withValues(alpha: 0.18),
                foregroundColor: Colors.white,
              ),
              icon: const Icon(Icons.close_rounded, size: 22),
              onPressed: () => Navigator.of(context).pop(),
            ),
          ),
        ],
      ),
      body: Stack(
        children: [
          Positioned.fill(
            child: PageView.builder(
              controller: _pageController,
              physics: const BouncingScrollPhysics(),
              itemCount: totalPages,
              onPageChanged: (index) => setState(() => _currentPage = index),
              itemBuilder: (context, index) {
                final folder = widget.volume == 1 ? 'sgk1' : 'sgk2';
                final imagePath = 'assets/images/$folder/SGK6_$index.jpg';

                return Padding(
                  padding: const EdgeInsets.fromLTRB(14, 8, 14, 96),
                  child: Center(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(14),
                      child: Image.asset(
                        imagePath,
                        fit: BoxFit.contain,
                        errorBuilder: (_, __, ___) => Container(
                          padding: const EdgeInsets.all(24),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.08),
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.menu_book_rounded, color: Colors.white54, size: 48),
                              const SizedBox(height: 12),
                              Text(
                                'Trang $index (Tập ${widget.volume})',
                                style: const TextStyle(color: Colors.white70, fontWeight: FontWeight.w700),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          Positioned(
            left: 16,
            right: 16,
            bottom: 14,
            child: SafeArea(
              top: false,
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 220),
                child: lessonInfo != null
                    ? GestureDetector(
                  key: ValueKey('${lessonInfo['unitId']}_${lessonInfo['isUnlocked']}'),
                  onTap: () => _handleLessonTap(lessonInfo),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
                    decoration: BoxDecoration(
                      gradient: lessonInfo['isUnlocked'] == true
                          ? LinearGradient(
                        colors: [primaryColor, gradientColor],
                        begin: Alignment.centerLeft,
                        end: Alignment.centerRight,
                      )
                          : const LinearGradient(
                        colors: [Color(0xFF334155), Color(0xFF475569)],
                      ),
                      borderRadius: BorderRadius.circular(18),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.35),
                          blurRadius: 14,
                          offset: const Offset(0, 5),
                        ),
                      ],
                    ),
                    child: Row(
                      children: [
                        Icon(
                          lessonInfo['isUnlocked'] == true
                              ? (lessonInfo['isReview'] == true
                              ? Icons.assignment_turned_in_rounded
                              : Icons.auto_stories_rounded)
                              : Icons.lock_rounded,
                          color: Colors.white,
                          size: 22,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${lessonInfo['title']} (${lessonInfo['pageRange']})',
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w900,
                                  color: Colors.white,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                lessonInfo['isUnlocked'] == true
                                    ? (lessonInfo['isReview'] == true
                                    ? 'Bấm vào để ôn tập & làm bài kiểm tra định kỳ'
                                    : 'Bấm vào để học Unit ${lessonInfo['unitNumber']}')
                                    : lessonInfo['lockHint'].toString(),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: Colors.white70,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Icon(
                          lessonInfo['isUnlocked'] == true
                              ? Icons.arrow_forward_ios_rounded
                              : Icons.lock_outline_rounded,
                          color: Colors.white,
                          size: 16,
                        ),
                      ],
                    ),
                  ),
                )
                    : const SizedBox.shrink(),
              ),
            ),
          ),
        ],
      ),
    );
  }
}