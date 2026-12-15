import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/services/realtime_service.dart';
import '../../../core/services/user_service.dart';
import '../../../core/utils/logout_helper.dart';
import '../../../core/widgets/theme_toggle_card.dart';
import '../widgets/child_selector_sheet.dart';
import 'parent_edit_profile_screen.dart';

class ParentProfileScreen extends StatefulWidget {
  final String phoneNumber;
  final List childrenList;
  final int selectedChildIndex;
  final ValueChanged onSelectChild;

  const ParentProfileScreen({
    super.key,
    this.phoneNumber = '',
    required this.childrenList,
    required this.selectedChildIndex,
    required this.onSelectChild,
  });

  @override
  State<ParentProfileScreen> createState() => _ParentProfileScreenState();
}

class _ParentProfileScreenState extends State<ParentProfileScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  final ImagePicker _picker = ImagePicker();
  String _fullName = 'Phụ huynh ERM-6';
  String _phoneNumber = '';
  String? _avatarUrl;
  File? _pickedLocalImage;
  bool _isUploadingAvatar = false;
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _phoneNumber = widget.phoneNumber;
    _applyUserMap(AuthService.currentUser);
    _fetchLatestProfile();
    _unsubRealtime = RealtimeService.subscribe(
      ['users', 'profile', 'family'],
      _fetchLatestProfile,
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  void _applyUserMap(Map<String, dynamic>? user) {
    if (user == null) return;
    final name = user['fullName'] ?? user['full_name'];
    final phone = user['phoneNumber'] ?? user['phone_number'];
    final rawAvatar = user['avatarUrl'] ?? user['avatar_url'];

    setState(() {
      if (name != null && name.toString().trim().isNotEmpty) _fullName = name.toString();
      if (phone != null && phone.toString().trim().isNotEmpty) _phoneNumber = phone.toString();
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

  Future<void> _openEditProfile() async {
    final dynamic result = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ParentEditProfileScreen(
          initialFullName: _fullName,
          phoneNumber: _phoneNumber,
          avatarUrl: _avatarUrl,
        ),
      ),
    );

    if (result is Map && mounted) {
      setState(() {
        if (result['fullName'] != null && result['fullName'].toString().isNotEmpty) {
          _fullName = result['fullName'].toString();
        }
      });
    }
  }

  Future<void> _pickAndUploadAvatar(ImageSource source) async {
    try {
      final XFile? picked = await _picker.pickImage(
        source: source,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 85,
      );
      if (picked == null) return;

      final file = File(picked.path);
      setState(() {
        _pickedLocalImage = file;
        _isUploadingAvatar = true;
      });

      final res = await UserService.uploadAvatar(file);
      if (!mounted) return;
      setState(() => _isUploadingAvatar = false);

      if (res['success'] == true) {
        final data = res['data'];
        if (data is Map<String, dynamic>) {
          _applyUserMap(data);
        }
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Cập nhật ảnh đại diện thành công!'),
            backgroundColor: Color(0xFF047857),
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(res['message']?.toString() ?? 'Tải ảnh thất bại!'),
            backgroundColor: const Color(0xFFDC2626),
          ),
        );
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _isUploadingAvatar = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không thể chọn ảnh: $e')),
      );
    }
  }

  void _showPickAvatarSheet() {
    if (_isUploadingAvatar) return;
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) => Container(
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 26),
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Đổi ảnh đại diện phụ huynh',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: _textPrimary),
              ),
              const SizedBox(height: 12),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.photo_library_rounded, color: _primaryBlue),
                title: const Text('Chọn từ thư viện ảnh', style: TextStyle(fontWeight: FontWeight.w700)),
                onTap: () {
                  Navigator.pop(sheetCtx);
                  _pickAndUploadAvatar(ImageSource.gallery);
                },
              ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.camera_alt_rounded, color: _primaryBlue),
                title: const Text('Chụp ảnh mới', style: TextStyle(fontWeight: FontWeight.w700)),
                onTap: () {
                  Navigator.pop(sheetCtx);
                  _pickAndUploadAvatar(ImageSource.camera);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final displayPhone = _phoneNumber.isNotEmpty ? _phoneNumber : 'Chưa cập nhật';

    return RefreshIndicator(
      onRefresh: _fetchLatestProfile,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: AppThemeColors.of(context).card,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: AppThemeColors.of(context).border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      GestureDetector(
                        onTap: _showPickAvatarSheet,
                        child: Stack(
                          alignment: Alignment.bottomRight,
                          children: [
                            Container(
                              width: 66,
                              height: 66,
                              decoration: BoxDecoration(
                                color: _primaryBlue.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(20),
                                child: _pickedLocalImage != null
                                    ? Image.file(_pickedLocalImage!, fit: BoxFit.cover)
                                    : (_avatarUrl != null && _avatarUrl!.isNotEmpty
                                    ? Image.network(
                                  _avatarUrl!,
                                  fit: BoxFit.cover,
                                  errorBuilder: (_, __, ___) => const Icon(
                                    Icons.family_restroom_rounded,
                                    color: _primaryBlue,
                                    size: 32,
                                  ),
                                )
                                    : const Icon(
                                  Icons.family_restroom_rounded,
                                  color: _primaryBlue,
                                  size: 32,
                                )),
                              ),
                            ),
                            if (_isUploadingAvatar)
                              const Positioned.fill(
                                child: Center(
                                  child: SizedBox(
                                    width: 22,
                                    height: 22,
                                    child: CircularProgressIndicator(strokeWidth: 2.2),
                                  ),
                                ),
                              ),
                            Container(
                              padding: const EdgeInsets.all(5),
                              decoration: BoxDecoration(
                                color: _primaryBlue,
                                shape: BoxShape.circle,
                                border: Border.all(color: Colors.white, width: 1.8),
                              ),
                              child: const Icon(Icons.camera_alt_rounded, color: Colors.white, size: 12),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _fullName,
                              style: TextStyle(
                                fontSize: 17,
                                fontWeight: FontWeight.w900,
                                color: AppThemeColors.of(context).textPrimary,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              _phoneNumber.isNotEmpty ? 'Phụ huynh • $_phoneNumber' : 'Tài khoản Phụ huynh',
                              style: TextStyle(
                                fontSize: 12.5,
                                color: AppThemeColors.of(context).textSecondary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                      TextButton.icon(
                        onPressed: _showPickAvatarSheet,
                        icon: const Icon(Icons.photo_camera_outlined, size: 17, color: _primaryBlue),
                        label: const Text(
                          'Đổi ảnh',
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                            color: _primaryBlue,
                          ),
                        ),
                        style: TextButton.styleFrom(
                          backgroundColor: _primaryBlue.withValues(alpha: 0.08),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                      ),
                    ],
                  ),
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 14),
                    child: Divider(height: 1, color: Color(0xFFE2E8F0)),
                  ),
                  _buildInfoRow(
                    icon: Icons.phone_android_rounded,
                    label: 'Số điện thoại',
                    value: displayPhone,
                  ),
                  const SizedBox(height: 16),
                  OutlinedButton.icon(
                    onPressed: _openEditProfile,
                    icon: const Icon(Icons.edit_outlined, size: 17, color: _primaryBlue),
                    label: const Text(
                      'Chỉnh sửa thông tin',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: _primaryBlue,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      side: BorderSide(color: _primaryBlue.withValues(alpha: 0.3)),
                      backgroundColor: const Color(0xFFF8FAFF),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 22),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Học sinh liên kết (${widget.childrenList.length})',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w900,
                    color: AppThemeColors.of(context).textPrimary,
                  ),
                ),
                Text(
                  'Chạm để chuyển',
                  style: TextStyle(fontSize: 12, color: AppThemeColors.of(context).textSecondary),
                ),
              ],
            ),
            const SizedBox(height: 10),
            for (int i = 0; i < widget.childrenList.length; i++) ...[
              Builder(
                builder: (_) {
                  final child = widget.childrenList[i] as ChildInfo;
                  final isSelected = i == widget.selectedChildIndex;
                  return GestureDetector(
                    onTap: () => widget.onSelectChild(i),
                    child: Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(15),
                      decoration: BoxDecoration(
                        color: isSelected
                            ? (AppThemeColors.of(context).isDark
                                ? const Color(0xFF1E3A8A).withValues(alpha: 0.35)
                                : const Color(0xFFF0F7FF))
                            : AppThemeColors.of(context).card,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: isSelected ? _primaryBlue : AppThemeColors.of(context).border,
                          width: isSelected ? 1.5 : 1,
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 42,
                            height: 42,
                            decoration: BoxDecoration(
                              color: isSelected ? _primaryBlue : const Color(0xFFF1F5F9),
                              borderRadius: BorderRadius.circular(13),
                            ),
                            child: Icon(
                              Icons.school_rounded,
                              color: isSelected ? Colors.white : _textSecondary,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  child.name,
                                  style: TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: AppThemeColors.of(context).textPrimary,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  child.className,
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: AppThemeColors.of(context).textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: isSelected ? _primaryBlue : const Color(0xFFF1F5F9),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              isSelected ? 'Đang xem' : 'Chọn xem',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                color: isSelected ? Colors.white : _textSecondary,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ],
            const SizedBox(height: 12),
            const ThemeToggleCard(),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: () => confirmAndLogout(context),
              icon: const Icon(Icons.logout_rounded, size: 18),
              label: const Text(
                'Đăng xuất tài khoản',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFFFE4E6),
                foregroundColor: const Color(0xFFBE123C),
                padding: const EdgeInsets.symmetric(vertical: 15),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                elevation: 0,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoRow({
    required IconData icon,
    required String label,
    required String value,
  }) {
    final colors = AppThemeColors.of(context);
    return Row(
      children: [
        Icon(icon, size: 18, color: colors.textSecondary),
        const SizedBox(width: 10),
        Text(
          '$label:',
          style: TextStyle(fontSize: 13, color: colors.textSecondary),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: colors.textPrimary),
          ),
        ),
      ],
    );
  }
}