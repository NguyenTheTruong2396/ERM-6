import 'package:flutter/material.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/services/family_service.dart';
import '../../../core/services/realtime_service.dart';
import '../../../core/services/user_service.dart';
import '../../../core/utils/logout_helper.dart';
import '../../../core/widgets/theme_toggle_card.dart';
import '../services/analytics_service.dart';
import '../services/class_service.dart';
import '../services/lesson_service.dart';
import 'exam/exam_history_screen.dart';
import 'knowledge_analytics_screen.dart';
import 'student_account_detail_screen.dart';

class StudentProfileScreen extends StatefulWidget {
  final String studentName;
  final bool isSchoolStudent;
  final String? avatarUrl;

  const StudentProfileScreen({
    super.key,
    this.studentName = 'Học sinh ERM-6',
    this.isSchoolStudent = false,
    this.avatarUrl,
  });

  @override
  State<StudentProfileScreen> createState() => _StudentProfileScreenState();
}

class _StudentProfileScreenState extends State<StudentProfileScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  late String _fullName;
  String _studentCode = 'HS2026';
  String _email = '';
  String _className = 'Chưa xếp lớp';
  String _parentPhone = 'Chưa cập nhật';
  String? _avatarUrl;
  late bool _isSchool;
  List _linkedParents = [];

  int _completedUnits = 0;
  int _totalUnits = 12;
  double _averageScore = 0;
  int _totalExamsTaken = 0;
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _fullName = widget.studentName;
    _avatarUrl = widget.avatarUrl;
    _isSchool = widget.isSchoolStudent;
    _applyUserMap(AuthService.currentUser);
    _refreshAllData();
    _unsubRealtime = RealtimeService.subscribe(
      ['users', 'profile', 'classes', 'family', 'lessons', 'tests', 'analytics'],
      _refreshAllData,
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  Future<void> _refreshAllData() async {
    await Future.wait([
      _fetchLatestProfile(),
      _fetchLinkedParents(),
      _fetchStudentClass(),
      _fetchStats(),
    ]);
  }

  Future<void> _fetchStudentClass() async {
    final res = await StudentClassService.getMyClass();
    if (!mounted) return;
    if (res['success'] == true) {
      final data = res['data'];
      if (data is Map<String, dynamic>) {
        final name = data['name']?.toString().trim() ?? '';
        final schoolYear = data['schoolYear']?.toString().trim() ?? '';
        setState(() {
          if (name.isNotEmpty) {
            _isSchool = true;
            _className = schoolYear.isNotEmpty ? '$name ($schoolYear)' : name;
          } else {
            _className = 'Chưa xếp lớp';
            _isSchool = (_parentPhone != 'Chưa cập nhật') || _linkedParents.isNotEmpty;
          }
        });
      } else {
        setState(() {
          _className = 'Chưa xếp lớp';
          _isSchool = (_parentPhone != 'Chưa cập nhật') || _linkedParents.isNotEmpty;
        });
      }
    } else if (res['statusCode'] == 404) {
      setState(() {
        _className = 'Chưa xếp lớp';
        _isSchool = (_parentPhone != 'Chưa cập nhật') || _linkedParents.isNotEmpty;
      });
    }
  }

  Future<void> _fetchStats() async {
    final results = await Future.wait([
      LessonService.getUnits(),
      StudentAnalyticsService.getMyKnowledge(),
    ]);
    if (!mounted) return;

    final unitsRes = results[0];
    final analyticsRes = results[1];

    int completedUnits = 0;
    int totalUnits = 0;
    if (unitsRes['success'] == true && unitsRes['data'] is List) {
      for (final u in unitsRes['data'] as List) {
        if (u is Map<String, dynamic> && u['unitNumber'] != null) {
          totalUnits++;
          final total = (u['totalLessons'] as num?)?.toInt() ?? 0;
          final done = (u['completedLessons'] as num?)?.toInt() ?? 0;
          if (total > 0 && done >= total) {
            completedUnits++;
          }
        }
      }
    }

    double avgScore = _averageScore;
    int totalExams = _totalExamsTaken;
    if (analyticsRes['success'] == true && analyticsRes['data'] is Map<String, dynamic>) {
      final summary = analyticsRes['data']['summary'];
      if (summary is Map<String, dynamic>) {
        avgScore = (summary['averageScore'] as num?)?.toDouble() ?? 0;
        totalExams = (summary['totalExamsTaken'] as num?)?.toInt() ?? 0;
      }
    }

    setState(() {
      _completedUnits = completedUnits;
      if (totalUnits > 0) _totalUnits = totalUnits;
      _averageScore = avgScore;
      _totalExamsTaken = totalExams;
    });
  }

  void _applyUserMap(Map<String, dynamic>? user) {
    if (user == null) return;
    final id = user['id'];
    final name = user['fullName'] ?? user['full_name'];
    final email = user['email'];
    final classId = user['classroomId'] ?? user['classroom_id'];
    final rawClassName = user['classroomName'] ?? user['classroom_name'];
    final pPhone = user['parentPhone'] ?? user['parent_phone'];
    final rawAvatar = user['avatarUrl'] ?? user['avatar_url'];

    final hasClass = classId != null || (rawClassName != null && rawClassName.toString().trim().isNotEmpty);
    final hasParentPhone = pPhone != null && pPhone.toString().trim().isNotEmpty;

    setState(() {
      if (id != null) _studentCode = 'HS2026-${id.toString().padLeft(4, '0')}';
      if (name != null && name.toString().trim().isNotEmpty) _fullName = name.toString();
      if (email != null) _email = email.toString();
      _isSchool = hasClass || hasParentPhone || _linkedParents.isNotEmpty;
      if (rawClassName != null && rawClassName.toString().trim().isNotEmpty) {
        _className = rawClassName.toString().trim();
      } else if (classId != null) {
        _className = 'Lớp ID: $classId';
      } else {
        _className = 'Chưa xếp lớp';
      }
      _parentPhone = hasParentPhone ? pPhone.toString() : 'Chưa cập nhật';
      if (rawAvatar != null && rawAvatar.toString().trim().isNotEmpty) {
        _avatarUrl = UserService.resolveAvatarUrl(rawAvatar.toString());
      } else {
        _avatarUrl = null;
      }
    });
  }

  Future<void> _fetchLatestProfile() async {
    final res = await UserService.getMyProfile();
    if (!mounted) return;
    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
      _applyUserMap(res['data'] as Map<String, dynamic>);
    }
  }

  Future<void> _fetchLinkedParents() async {
    final res = await FamilyService.getMyParents();
    if (!mounted) return;
    if (res['success'] == true && res['data'] is List) {
      final rawList = res['data'] as List;
      final List list = [];
      String? linkedClassName;

      for (final item in rawList) {
        if (item is Map<String, dynamic>) {
          list.add(item);
          if (item['student'] is Map<String, dynamic>) {
            final cName = item['student']['classroomName']?.toString().trim();
            if (cName != null && cName.isNotEmpty) {
              linkedClassName = cName;
            }
          }
        }
      }

      setState(() {
        _linkedParents = list;
        _isSchool = list.isNotEmpty || _className != 'Chưa xếp lớp' || _parentPhone != 'Chưa cập nhật';
        if (linkedClassName != null) _className = linkedClassName;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardColor = isDark ? const Color(0xFF0F172A) : Colors.white;
    final subCardColor = isDark ? const Color(0xFF1E293B) : const Color(0xFFF8FAFC);
    final borderColor = isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0);
    final textPrimary = isDark ? const Color(0xFFF8FAFC) : _textPrimary;
    final textSecondary = isDark ? const Color(0xFF94A3B8) : _textSecondary;

    return RefreshIndicator(
      onRefresh: _refreshAllData,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 115),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: borderColor),
              ),
              child: Column(
                children: [
                  Container(
                    width: 72,
                    height: 72,
                    decoration: const BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                        colors: [_primaryBlue, _gradientCyan],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                    ),
                    child: ClipOval(
                      child: _avatarUrl != null && _avatarUrl!.isNotEmpty
                          ? Image.network(
                        _avatarUrl!,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) =>
                        const Icon(Icons.person_rounded, color: Colors.white, size: 36),
                      )
                          : const Icon(Icons.person_rounded, color: Colors.white, size: 36),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    _fullName,
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      color: textPrimary,
                    ),
                  ),
                  const SizedBox(height: 10),
                  InkWell(
                    borderRadius: BorderRadius.circular(20),
                    onTap: () async {
                      final newAvatar = await Navigator.push<String>(
                        context,
                        MaterialPageRoute(
                          builder: (_) => StudentAccountDetailScreen(
                            studentName: _fullName,
                            email: _email,
                            isSchoolStudent: _isSchool,
                            avatarUrl: _avatarUrl,
                          ),
                        ),
                      );
                      if (!mounted) return;
                      _applyUserMap(AuthService.currentUser);
                      if (newAvatar != null && newAvatar.isNotEmpty) {
                        setState(() => _avatarUrl = newAvatar);
                      }
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      decoration: BoxDecoration(
                        color: const Color(0xFFE0F2FE),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            'Xem thông tin & Cài đặt tài khoản',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                              color: _primaryBlue,
                            ),
                          ),
                          SizedBox(width: 4),
                          Icon(Icons.arrow_forward_ios_rounded, size: 12, color: _primaryBlue),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: subCardColor,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: borderColor),
                    ),
                    child: Column(
                      children: [
                        _buildBasicInfoRow(Icons.badge_outlined, 'Mã học sinh', _studentCode),
                        Divider(height: 16, color: borderColor),
                        _buildBasicInfoRow(
                          Icons.email_outlined,
                          'Gmail',
                          _email.isNotEmpty ? _email : 'Chưa cập nhật',
                        ),
                        if (_isSchool) ...[
                          Divider(height: 16, color: borderColor),
                          _buildBasicInfoRow(Icons.class_outlined, 'Lớp', _className),
                          Divider(height: 16, color: borderColor),
                          _buildBasicInfoRow(Icons.phone_outlined, 'SĐT phụ huynh', _parentPhone),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),

            // Thẻ hiển thị Phụ huynh đã liên kết từ API /api/family/my-parents
            if (_linkedParents.isNotEmpty) ...[
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.family_restroom_rounded, size: 19, color: _primaryBlue),
                        const SizedBox(width: 8),
                        Text(
                          'Phụ huynh liên kết (${_linkedParents.length})',
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w900,
                            color: _textPrimary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    for (int i = 0; i < _linkedParents.length; i++) ...[
                      Builder(
                        builder: (_) {
                          final parent = _linkedParents[i]['parent'] is Map<String, dynamic>
                              ? _linkedParents[i]['parent'] as Map<String, dynamic>
                              : <String, dynamic>{};
                          final pName = parent['fullName']?.toString() ?? 'Phụ huynh';
                          final pPhone = parent['phoneNumber']?.toString() ?? 'Chưa cập nhật SĐT';

                          return Container(
                            margin: EdgeInsets.only(bottom: i == _linkedParents.length - 1 ? 0 : 8),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF0F7FF),
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: _primaryBlue.withValues(alpha: 0.2)),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 38,
                                  height: 38,
                                  decoration: BoxDecoration(
                                    color: _primaryBlue.withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(11),
                                  ),
                                  child: const Icon(Icons.person_rounded, color: _primaryBlue, size: 20),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        pName,
                                        style: const TextStyle(
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w800,
                                          color: _textPrimary,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        'SĐT: $pPhone',
                                        style: const TextStyle(fontSize: 12, color: _textSecondary),
                                      ),
                                    ],
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFDCFCE7),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: const Text(
                                    'Đã liên kết',
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                      color: Color(0xFF15803D),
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
            ],

            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _buildStatCard(
                    'Unit hoàn thành',
                    '$_completedUnits / $_totalUnits',
                    Icons.check_circle_rounded,
                    const Color(0xFF047857),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _buildStatCard(
                    'Điểm trung bình',
                    _totalExamsTaken > 0 ? _averageScore.toStringAsFixed(1) : '--',
                    Icons.star_rounded,
                    const Color(0xFFD97706),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            _buildMenuActionCard(
              icon: Icons.history_edu_rounded,
              color: _primaryBlue,
              title: 'Lịch sử bài kiểm tra',
              subtitle: _totalExamsTaken > 0
                  ? 'Xem lại $_totalExamsTaken bài đã nộp & đáp án chi tiết'
                  : 'Xem các bài kiểm tra định kỳ đã hoàn thành',
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const ExamHistoryScreen()),
              ),
            ),
            const SizedBox(height: 10),
            _buildMenuActionCard(
              icon: Icons.analytics_rounded,
              color: const Color(0xFF0284C7),
              title: 'Phân tích kiến thức (KC)',
              subtitle: 'Theo dõi mức độ thành thạo & lỗ hổng kiến thức',
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const KnowledgeAnalyticsScreen()),
              ),
            ),
            const SizedBox(height: 10),
            const ThemeToggleCard(),
            const SizedBox(height: 20),
            OutlinedButton.icon(
              onPressed: () => confirmAndLogout(context),
              icon: const Icon(Icons.logout_rounded, size: 19, color: Color(0xFFDC2626)),
              label: const Text(
                'Đăng xuất tài khoản',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFFDC2626),
                ),
              ),
              style: OutlinedButton.styleFrom(
                backgroundColor: cardColor,
                padding: const EdgeInsets.symmetric(vertical: 14),
                side: BorderSide(
                  color: isDark ? const Color(0xFF7F1D1D) : const Color(0xFFFECACA),
                ),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBasicInfoRow(IconData icon, String label, String value) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? const Color(0xFFF8FAFC) : _textPrimary;
    final textSecondary = isDark ? const Color(0xFF94A3B8) : _textSecondary;

    return Row(
      children: [
        Icon(icon, size: 17, color: _primaryBlue),
        const SizedBox(width: 8),
        Text(
          label,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
            color: textSecondary,
          ),
        ),
        const Spacer(),
        Text(
          value,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w800,
            color: textPrimary,
          ),
        ),
      ],
    );
  }

  Widget _buildMenuActionCard({
    required IconData icon,
    required Color color,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardColor = isDark ? const Color(0xFF0F172A) : Colors.white;
    final borderColor = isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0);
    final textPrimary = isDark ? const Color(0xFFF8FAFC) : _textPrimary;
    final textSecondary = isDark ? const Color(0xFF94A3B8) : _textSecondary;

    return InkWell(
      borderRadius: BorderRadius.circular(18),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(
          color: cardColor,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: borderColor),
        ),
        child: Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: color, size: 22),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: textPrimary),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: TextStyle(fontSize: 12, color: textSecondary),
                  ),
                ],
              ),
            ),
            Icon(Icons.chevron_right_rounded, color: textSecondary),
          ],
        ),
      ),
    );
  }

  Widget _buildStatCard(String label, String value, IconData icon, Color color) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardColor = isDark ? const Color(0xFF0F172A) : Colors.white;
    final borderColor = isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0);
    final textPrimary = isDark ? const Color(0xFFF8FAFC) : _textPrimary;
    final textSecondary = isDark ? const Color(0xFF94A3B8) : _textSecondary;

    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: cardColor,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 22),
          const SizedBox(height: 8),
          Text(
            value,
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: textPrimary),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: textSecondary),
          ),
        ],
      ),
    );
  }
}