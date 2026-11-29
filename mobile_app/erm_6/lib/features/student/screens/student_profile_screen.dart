import 'package:flutter/material.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/services/user_service.dart';
import '../../../core/utils/logout_helper.dart';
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

  @override
  void initState() {
    super.initState();
    _fullName = widget.studentName;
    _avatarUrl = widget.avatarUrl;
    _isSchool = widget.isSchoolStudent;
    _applyUserMap(AuthService.currentUser);
    _fetchLatestProfile();
  }

  void _applyUserMap(Map<String, dynamic>? user) {
    if (user == null) return;
    final id = user['id'];
    final name = user['fullName'] ?? user['full_name'];
    final email = user['email'];
    final classId = user['classroomId'] ?? user['classroom_id'];
    final pPhone = user['parentPhone'] ?? user['parent_phone'];
    final rawAvatar = user['avatarUrl'] ?? user['avatar_url'];

    final hasClass = classId != null;
    final hasParentPhone = pPhone != null && pPhone.toString().trim().isNotEmpty;

    setState(() {
      if (id != null) _studentCode = 'HS2026-${id.toString().padLeft(4, '0')}';
      if (name != null && name.toString().trim().isNotEmpty) _fullName = name.toString();
      if (email != null) _email = email.toString();
      _isSchool = hasClass || hasParentPhone;
      if (hasClass) {
        _className = 'Lớp ID: $classId';
      }
      if (hasParentPhone) {
        _parentPhone = pPhone.toString();
      }
      if (rawAvatar != null && rawAvatar.toString().trim().isNotEmpty) {
        _avatarUrl = UserService.resolveAvatarUrl(rawAvatar.toString());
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

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _fetchLatestProfile,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 115),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: const Color(0xFFE2E8F0)),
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
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      color: _textPrimary,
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
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      children: [
                        _buildBasicInfoRow(Icons.badge_outlined, 'Mã học sinh', _studentCode),
                        const Divider(height: 16, color: Color(0xFFE2E8F0)),
                        _buildBasicInfoRow(
                          Icons.email_outlined,
                          'Gmail',
                          _email.isNotEmpty ? _email : 'Chưa cập nhật',
                        ),
                        if (_isSchool) ...[
                          const Divider(height: 16, color: Color(0xFFE2E8F0)),
                          _buildBasicInfoRow(Icons.class_outlined, 'Lớp', _className),
                          const Divider(height: 16, color: Color(0xFFE2E8F0)),
                          _buildBasicInfoRow(Icons.phone_outlined, 'SĐT phụ huynh', _parentPhone),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _buildStatCard(
                    'Unit hoàn thành',
                    '2 / 12',
                    Icons.check_circle_rounded,
                    const Color(0xFF047857),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _buildStatCard(
                    'Điểm trung bình',
                    '8.5',
                    Icons.star_rounded,
                    const Color(0xFFD97706),
                  ),
                ),
              ],
            ),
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
                backgroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
                side: const BorderSide(color: Color(0xFFFECACA)),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBasicInfoRow(IconData icon, String label, String value) {
    return Row(
      children: [
        Icon(icon, size: 17, color: _primaryBlue),
        const SizedBox(width: 8),
        Text(
          label,
          style: const TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
            color: _textSecondary,
          ),
        ),
        const Spacer(),
        Text(
          value,
          style: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w800,
            color: _textPrimary,
          ),
        ),
      ],
    );
  }

  Widget _buildStatCard(String label, String value, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 22),
          const SizedBox(height: 8),
          Text(
            value,
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: _textPrimary),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: _textSecondary),
          ),
        ],
      ),
    );
  }
}