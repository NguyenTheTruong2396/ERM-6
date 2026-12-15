import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/services/realtime_service.dart';
import '../../services/lesson_service.dart';
import '../exam/unit_test_screen.dart';
import '../sgk_book_reader_screen.dart';
import 'grammar_lesson_screen.dart';
import 'skills_practice_screen.dart';
import 'vocabulary_flashcard_screen.dart';

class UnitDetailScreen extends StatefulWidget {
  final int unitId;
  final int unitNumber;
  final String unitTitle;
  final String? milestoneCode;

  const UnitDetailScreen({
    super.key,
    required this.unitId,
    required this.unitNumber,
    required this.unitTitle,
    this.milestoneCode,
  });

  @override
  State<UnitDetailScreen> createState() => _UnitDetailScreenState();
}

class _UnitDetailScreenState extends State<UnitDetailScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  bool _isLoading = true;
  List _lessons = [];
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _loadLessons();
    _unsubRealtime = RealtimeService.subscribe(
      ['lessons', 'tests', 'analytics'],
      _loadLessons,
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  Future<void> _loadLessons() async {
    final res = await LessonService.getLessonsByUnit(widget.unitId);
    if (!mounted) return;
    if (res['success'] == true && res['data'] is List) {
      final List parsed = [];
      for (final item in res['data'] as List) {
        if (item is Map<String, dynamic>) parsed.add(item);
      }
      setState(() {
        _lessons = parsed;
        _isLoading = false;
      });
    } else if (_isLoading) {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _openVocabulary() async {
    if (_lessons.isEmpty) return;
    final int vocabLessonId = (_lessons[0]['id'] as num).toInt();
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => VocabularyFlashcardScreen(
          lessonId: vocabLessonId,
          unitTitle: 'Từ vựng • ${widget.unitTitle}',
        ),
      ),
    );
    _loadLessons();
  }

  Future<void> _openGrammar() async {
    if (_lessons.isEmpty) return;
    final int grammarLessonId = (_lessons.length >= 2 ? _lessons[1]['id'] : _lessons[0]['id']) as int;
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => GrammarLessonScreen(
          lessonId: grammarLessonId,
          unitId: widget.unitId,
          unitTitle: 'Ngữ pháp • ${widget.unitTitle}',
        ),
      ),
    );
    _loadLessons();
  }

  Future<void> _openLesson(Map<String, dynamic> lessonItem) async {
    final bool isUnlocked = lessonItem['isUnlocked'] == true;
    if (!isUnlocked) {
      ScaffoldMessenger.of(context).hideCurrentSnackBar();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text(
            'Em hãy hoàn thành bài học ngay phía trên để mở khóa bài này nhé!',
            style: TextStyle(fontWeight: FontWeight.w700),
          ),
          backgroundColor: const Color(0xFF334155),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      );
      return;
    }

    final int lessonId = (lessonItem['id'] as num).toInt();
    final String title = lessonItem['title']?.toString() ?? 'Bài học';

    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => SkillsPracticeScreen(
          lessonId: lessonId,
          unitTitle: title,
        ),
      ),
    );
    _loadLessons();
  }

  int _initialBookPageForUnit() {
    const unitStartPages = {
      1: 6,
      2: 16,
      3: 26,
      4: 38,
      5: 48,
      6: 58,
      7: 6,
      8: 16,
      9: 26,
      10: 38,
      11: 48,
      12: 58,
    };
    if (unitStartPages.containsKey(widget.unitNumber)) {
      return unitStartPages[widget.unitNumber]!;
    }
    if (widget.unitId == 4 || widget.unitId == 12 || widget.unitNumber == 13 || widget.unitNumber == 15 || widget.unitNumber == 101 || widget.unitNumber == 103) {
      return 36;
    }
    if (widget.unitId == 8 || widget.unitId == 16 || widget.unitNumber == 14 || widget.unitNumber == 16 || widget.unitNumber == 102 || widget.unitNumber == 104) {
      return 68;
    }
    return 6;
  }

  String _resolvedMilestoneCode() {
    if (widget.milestoneCode != null && widget.milestoneCode!.isNotEmpty) {
      return widget.milestoneCode!;
    }
    if (widget.unitId == 4 || widget.unitNumber == 13 || widget.unitNumber == 101) {
      return 'MILESTONE_1_3';
    }
    if (widget.unitId == 8 || widget.unitNumber == 14 || widget.unitNumber == 102) {
      return 'MILESTONE_4_6';
    }
    if (widget.unitId == 12 || widget.unitNumber == 15 || widget.unitNumber == 103) {
      return 'MILESTONE_7_9';
    }
    if (widget.unitId == 16 || widget.unitNumber == 16 || widget.unitNumber == 104) {
      return 'MILESTONE_10_12';
    }
    if (widget.unitNumber >= 1 && widget.unitNumber <= 3) return 'MILESTONE_1_3';
    if (widget.unitNumber >= 4 && widget.unitNumber <= 6) return 'MILESTONE_4_6';
    if (widget.unitNumber >= 7 && widget.unitNumber <= 9) return 'MILESTONE_7_9';
    return 'MILESTONE_10_12';
  }

  Widget _buildKnowledgeCard({
    required IconData icon,
    required Color accentColor,
    required Color bgColor,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    final colors = AppThemeColors.of(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: colors.card,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: colors.border),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: colors.isDark ? 0.2 : 0.03),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  color: colors.isDark ? accentColor.withValues(alpha: 0.16) : bgColor,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(icon, color: accentColor, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w900,
                        color: colors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: colors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded, color: accentColor, size: 22),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    final isVol1 = widget.unitId <= 8;
    final hasUnitKnowledge = widget.unitNumber <= 12 && _lessons.isNotEmpty;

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
          widget.unitTitle,
          style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
        ),
        actions: [
          TextButton.icon(
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => SgkBookReaderScreen(
                    volume: isVol1 ? 1 : 2,
                    initialPage: _initialBookPageForUnit(),
                  ),
                ),
              );
            },
            icon: const Icon(Icons.menu_book_rounded, size: 18, color: _primaryBlue),
            label: const Text(
              'Xem sách',
              style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: _primaryBlue),
            ),
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
        onRefresh: _loadLessons,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: const EdgeInsets.all(18),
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
                    Text(
                      widget.unitNumber <= 12
                          ? 'UNIT ${widget.unitNumber} • CHƯƠNG TRÌNH SGK'
                          : 'TỔNG ÔN • KIỂM TRA ĐỊNH KỲ',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.white70),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      widget.unitTitle,
                      style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900, color: Colors.white),
                    ),
                  ],
                ),
              ),

              if (hasUnitKnowledge) ...[
                const SizedBox(height: 22),
                Text(
                  'Kiến thức',
                  style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                ),
                const SizedBox(height: 12),
                _buildKnowledgeCard(
                  icon: Icons.style_rounded,
                  accentColor: _primaryBlue,
                  bgColor: const Color(0xFFEFF6FF),
                  title: 'Từ vựng (Flashcard & Phát âm)',
                  subtitle: 'Học từ mới, nghe phát âm chuẩn & luyện đọc AI',
                  onTap: _openVocabulary,
                ),
                if (_lessons.length >= 2)
                  _buildKnowledgeCard(
                    icon: Icons.menu_book_rounded,
                    accentColor: const Color(0xFF7C3AED),
                    bgColor: const Color(0xFFF5F3FF),
                    title: 'Ngữ pháp',
                    subtitle: 'Công thức, cấu trúc & dấu hiệu nhận biết',
                    onTap: _openGrammar,
                  ),
              ],

              const SizedBox(height: 14),
              Text(
                'Các bài học trong Unit',
                style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
              ),
              const SizedBox(height: 12),
              for (int i = 0; i < _lessons.length; i++) ...[
                Builder(
                  builder: (_) {
                    final item = _lessons[i];
                    final title = item['title']?.toString() ?? 'Bài ${i + 1}';
                    final progress = (item['progressPercent'] as num?)?.toInt() ?? 0;
                    final isCompleted = item['isCompleted'] == true;
                    final isUnlocked = item['isUnlocked'] == true;

                    return Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      decoration: BoxDecoration(
                        color: isCompleted
                            ? (colors.isDark
                                ? const Color(0xFF064E3B).withValues(alpha: 0.35)
                                : const Color(0xFFF0FDF8))
                            : colors.card,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: isCompleted
                              ? (colors.isDark
                                  ? const Color(0xFF10B981).withValues(alpha: 0.5)
                                  : const Color(0xFF6EE7B7))
                              : colors.border,
                        ),
                      ),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: () => _openLesson(item),
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Row(
                            children: [
                              Container(
                                width: 42,
                                height: 42,
                                decoration: BoxDecoration(
                                  color: isCompleted
                                      ? const Color(0xFF059669)
                                      : (isUnlocked
                                      ? _primaryBlue.withValues(alpha: 0.1)
                                      : colors.subCard),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Center(
                                  child: isCompleted
                                      ? const Icon(Icons.check_rounded, color: Colors.white, size: 20)
                                      : (!isUnlocked
                                      ? const Icon(Icons.lock_rounded, color: _textSecondary, size: 18)
                                      : Text(
                                    '${i + 1}',
                                    style: const TextStyle(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w900,
                                      color: _primaryBlue,
                                    ),
                                  )),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      title,
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w900,
                                        color: isUnlocked ? colors.textPrimary : colors.textSecondary,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      isCompleted
                                          ? 'Đã hoàn thành 100%'
                                          : (isUnlocked
                                          ? 'Tiến độ: $progress% • Chạm để vào học'
                                          : 'Hoàn thành bài trước để mở khóa'),
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                        color: isCompleted
                                            ? (colors.isDark ? const Color(0xFF34D399) : const Color(0xFF059669))
                                            : colors.textSecondary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Icon(
                                isUnlocked ? Icons.chevron_right_rounded : Icons.lock_outline_rounded,
                                color: isUnlocked ? _primaryBlue : _textSecondary,
                                size: 20,
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ],
              if (widget.milestoneCode != null || widget.unitNumber > 12) ...[
                const SizedBox(height: 10),
                Text(
                  'Bài kiểm tra định kỳ (Ngân hàng đề 50 câu)',
                  style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
                ),
                const SizedBox(height: 10),
                ElevatedButton.icon(
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => UnitTestScreen(
                          unitTitle: widget.unitTitle,
                          milestoneCode: _resolvedMilestoneCode(),
                        ),
                      ),
                    );
                  },
                  icon: const Icon(Icons.quiz_rounded, size: 20),
                  label: const Text(
                    'Làm bài kiểm tra tổng hợp',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF059669),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                    elevation: 0,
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