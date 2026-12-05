import 'package:flutter/material.dart';
import '../../services/lesson_service.dart';

class GrammarLessonScreen extends StatefulWidget {
  final int lessonId;
  final int? unitId;
  final String unitTitle;

  const GrammarLessonScreen({
    super.key,
    required this.lessonId,
    this.unitId,
    required this.unitTitle,
  });

  @override
  State<GrammarLessonScreen> createState() => _GrammarLessonScreenState();
}

class _GrammarLessonScreenState extends State<GrammarLessonScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  bool _isLoading = true;
  List _grammarList = [];

  @override
  void initState() {
    super.initState();
    _loadDetail();
  }

  Future<void> _loadDetail() async {
    setState(() => _isLoading = true);

    final List gList = [];

    if (widget.unitId != null) {
      final unitRes = await LessonService.getGrammarByUnit(widget.unitId!);
      if (!mounted) return;
      if (unitRes['success'] == true && unitRes['data'] is List) {
        for (final g in unitRes['data'] as List) {
          if (g is Map<String, dynamic>) gList.add(g);
        }
      }
    }

    if (gList.isEmpty) {
      final res = await LessonService.getLessonDetail(widget.lessonId);
      if (!mounted) return;
      if (res['success'] == true && res['data'] is Map<String, dynamic>) {
        final data = res['data'] as Map<String, dynamic>;
        if (data['grammar'] is List) {
          for (final g in data['grammar'] as List) {
            if (g is Map<String, dynamic>) gList.add(g);
          }
        }
      }
    }

    setState(() {
      _grammarList = gList;
      _isLoading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, color: _textPrimary, size: 20),
          onPressed: () {
            if (Navigator.of(context).canPop()) Navigator.of(context).pop();
          },
        ),
        title: const Text(
          'Ngữ pháp',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: _textPrimary),
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _grammarList.isEmpty
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text(
                        'Chưa tải được dữ liệu ngữ pháp.',
                        style: TextStyle(fontSize: 14, color: _textSecondary, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 12),
                      ElevatedButton.icon(
                        onPressed: _loadDetail,
                        icon: const Icon(Icons.refresh_rounded, size: 18),
                        label: const Text('Tải lại'),
                      ),
                    ],
                  ),
                )
              : SingleChildScrollView(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (final g in _grammarList) ...[
                        Builder(
                          builder: (_) {
                            final title = g['title']?.toString() ?? 'Chuyên đề ngữ pháp';
                            final summary = g['ruleSummary']?.toString().trim() ?? '';
                            final formula = g['formula']?.toString().trim() ?? '';
                            final signals = g['signals']?.toString().trim() ?? '';
                            final example = g['example']?.toString().trim() ?? '';

                            return Container(
                              margin: const EdgeInsets.only(bottom: 16),
                              padding: const EdgeInsets.all(18),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                    decoration: BoxDecoration(
                                      color: _primaryBlue.withValues(alpha: 0.1),
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      title,
                                      style: const TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w800,
                                        color: _primaryBlue,
                                      ),
                                    ),
                                  ),
                                  if (summary.isNotEmpty) ...[
                                    const SizedBox(height: 10),
                                    Text(
                                      summary,
                                      style: const TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w700,
                                        color: _textPrimary,
                                        height: 1.4,
                                      ),
                                    ),
                                  ],
                                  if (formula.isNotEmpty) ...[
                                    const SizedBox(height: 10),
                                    Container(
                                      width: double.infinity,
                                      padding: const EdgeInsets.all(12),
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFF0F7FF),
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                      child: Text(
                                        formula,
                                        style: const TextStyle(
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w800,
                                          color: _primaryBlue,
                                          height: 1.5,
                                        ),
                                      ),
                                    ),
                                  ],
                                  if (signals.isNotEmpty) ...[
                                    const SizedBox(height: 12),
                                    const Text(
                                      'Dấu hiệu nhận biết:',
                                      style: TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w800,
                                        color: _textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      signals,
                                      style: const TextStyle(fontSize: 13, color: _textSecondary, height: 1.4),
                                    ),
                                  ],
                                  if (example.isNotEmpty) ...[
                                    const SizedBox(height: 10),
                                    Text(
                                      'Ví dụ: $example',
                                      style: const TextStyle(
                                        fontSize: 13,
                                        fontStyle: FontStyle.italic,
                                        color: _textPrimary,
                                      ),
                                    ),
                                  ],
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
}
