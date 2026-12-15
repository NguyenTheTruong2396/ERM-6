import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/services/user_service.dart';

class StudentAccountDetailScreen extends StatefulWidget {
  final String studentName;
  final String email;
  final bool isSchoolStudent;
  final String? avatarUrl;

  const StudentAccountDetailScreen({
    super.key,
    required this.studentName,
    required this.email,
    required this.isSchoolStudent,
    this.avatarUrl,
  });

  @override
  State<StudentAccountDetailScreen> createState() => _StudentAccountDetailScreenState();
}

class _StudentAccountDetailScreenState extends State<StudentAccountDetailScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  final ImagePicker _picker = ImagePicker();
  final _oldPassCtrl = TextEditingController();
  final _newPassCtrl = TextEditingController();
  final _confirmPassCtrl = TextEditingController();

  late final TextEditingController _nameCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _dobCtrl;
  bool _gender = true; // true = Nam, false = Nữ

  bool _obscureOld = true;
  bool _obscureNew = true;
  bool _obscureConfirm = true;
  bool _isUploadingAvatar = false;
  bool _isChangingPassword = false;
  bool _isSavingProfile = false;

  String? _currentAvatarUrl;
  String _currentEmail = '';
  File? _pickedLocalImage;

  @override
  void initState() {
    super.initState();
    _currentAvatarUrl = widget.avatarUrl;
    _nameCtrl = TextEditingController(text: widget.studentName);
    _emailCtrl = TextEditingController();
    _phoneCtrl = TextEditingController();
    _dobCtrl = TextEditingController();

    _syncFromUserMap(AuthService.currentUser);
    _refreshProfileFromServer();
  }

  void _syncFromUserMap(Map<String, dynamic>? user) {
    final cachedEmail = (user?['email'] ?? user?['gmail'] ?? '').toString().trim();
    final resolvedEmail = widget.email.trim().isNotEmpty ? widget.email.trim() : cachedEmail;

    final fullName = (user?['fullName'] ?? user?['full_name'] ?? widget.studentName).toString().trim();
    final phone = (user?['phoneNumber'] ?? user?['phone_number'] ?? '').toString().trim();
    final rawDob = (user?['dob'] ?? '').toString().trim();
    final rawAvatar = (user?['avatarUrl'] ?? user?['avatar_url'] ?? '').toString().trim();

    setState(() {
      _currentEmail = resolvedEmail;
      _emailCtrl.text = resolvedEmail.isNotEmpty ? resolvedEmail : 'Chưa cập nhật';
      if (fullName.isNotEmpty) _nameCtrl.text = fullName;
      _phoneCtrl.text = phone;
      _dobCtrl.text = rawDob.length >= 10 ? rawDob.substring(0, 10) : rawDob;
      if (user?['gender'] is bool) {
        _gender = user!['gender'] as bool;
      }
      if (rawAvatar.isNotEmpty) {
        _currentAvatarUrl = UserService.resolveAvatarUrl(rawAvatar);
      }
    });
  }

  Future<void> _refreshProfileFromServer() async {
    final res = await UserService.getMyProfile();
    if (!mounted) return;
    if (res['success'] == true && res['data'] is Map<String, dynamic>) {
      _syncFromUserMap(res['data'] as Map<String, dynamic>);
    }
  }

  @override
  void dispose() {
    _oldPassCtrl.dispose();
    _newPassCtrl.dispose();
    _confirmPassCtrl.dispose();
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _dobCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDobDate() async {
    DateTime initial = DateTime(2014, 1, 1);
    final parsed = DateTime.tryParse(_dobCtrl.text.trim());
    if (parsed != null) initial = parsed;

    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1995),
      lastDate: DateTime.now(),
    );
    if (picked != null && mounted) {
      final mm = picked.month.toString().padLeft(2, '0');
      final dd = picked.day.toString().padLeft(2, '0');
      setState(() {
        _dobCtrl.text = '${picked.year}-$mm-$dd';
      });
    }
  }

  Future<void> _handleSavePersonalInfo() async {
    if (widget.isSchoolStudent || _isSavingProfile) return;
    final cleanName = _nameCtrl.text.trim();
    if (cleanName.isEmpty) {
      _showToast('Họ và tên không được để trống!', isError: true);
      return;
    }

    setState(() => _isSavingProfile = true);
    final res = await UserService.updateMyProfile(
      fullName: cleanName,
      phoneNumber: _phoneCtrl.text.trim(),
      dob: _dobCtrl.text.trim().isNotEmpty ? _dobCtrl.text.trim() : null,
      gender: _gender,
    );
    if (!mounted) return;
    setState(() => _isSavingProfile = false);

    if (res['success'] == true) {
      _showToast('Cập nhật thông tin cá nhân thành công!');
    } else {
      _showToast(res['message']?.toString() ?? 'Cập nhật thất bại!', isError: true);
    }
  }

  Future<void> _pickAndUploadImage(ImageSource source) async {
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
        String? serverUrl;
        if (data is Map<String, dynamic>) {
          serverUrl = UserService.resolveAvatarUrl(
            (data['avatarUrl'] ?? data['avatar_url'])?.toString(),
          );
        }
        setState(() {
          if (serverUrl != null && serverUrl.isNotEmpty) {
            _currentAvatarUrl = serverUrl;
          }
        });
        _showToast('Cập nhật ảnh đại diện thành công!');
      } else {
        _showToast(res['message']?.toString() ?? 'Tải ảnh thất bại!', isError: true);
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _isUploadingAvatar = false);
      _showToast('Không thể chọn ảnh: $e', isError: true);
    }
  }

  void _showPickImageOptions() {
    if (_isUploadingAvatar) return;
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) {
        return Container(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 26),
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
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: const Color(0xFFCBD5E1),
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                const Text(
                  'Cập nhật ảnh đại diện',
                  style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900, color: _textPrimary),
                ),
                const SizedBox(height: 12),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(
                      color: _primaryBlue.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(Icons.photo_library_rounded, color: _primaryBlue),
                  ),
                  title: const Text(
                    'Chọn ảnh từ thư viện máy',
                    style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: _textPrimary),
                  ),
                  subtitle: const Text(
                    'Tải ảnh từ bộ nhớ điện thoại lên hệ thống',
                    style: TextStyle(fontSize: 12, color: _textSecondary),
                  ),
                  onTap: () {
                    Navigator.pop(sheetCtx);
                    _pickAndUploadImage(ImageSource.gallery);
                  },
                ),
                const Divider(height: 12, color: Color(0xFFE2E8F0)),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(
                      color: _primaryBlue.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(Icons.camera_alt_rounded, color: _primaryBlue),
                  ),
                  title: const Text(
                    'Chụp ảnh mới',
                    style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: _textPrimary),
                  ),
                  subtitle: const Text(
                    'Sử dụng camera để chụp ảnh đại diện',
                    style: TextStyle(fontSize: 12, color: _textSecondary),
                  ),
                  onTap: () {
                    Navigator.pop(sheetCtx);
                    _pickAndUploadImage(ImageSource.camera);
                  },
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _handleSavePassword() async {
    final oldP = _oldPassCtrl.text.trim();
    final newP = _newPassCtrl.text.trim();
    final confirmP = _confirmPassCtrl.text.trim();

    if (oldP.isEmpty || newP.isEmpty || confirmP.isEmpty) {
      _showToast('Vui lòng nhập đầy đủ các ô mật khẩu.', isError: true);
      return;
    }
    if (newP.length < 6) {
      _showToast('Mật khẩu mới phải có ít nhất 6 ký tự.', isError: true);
      return;
    }
    if (newP != confirmP) {
      _showToast('Mật khẩu nhập lại chưa khớp.', isError: true);
      return;
    }

    setState(() => _isChangingPassword = true);
    final res = await UserService.changePassword(oldPassword: oldP, newPassword: newP);
    if (!mounted) return;
    setState(() => _isChangingPassword = false);

    if (res['success'] == true) {
      _oldPassCtrl.clear();
      _newPassCtrl.clear();
      _confirmPassCtrl.clear();
      FocusScope.of(context).unfocus();
      _showToast('Đổi mật khẩu thành công!');
    } else {
      _showToast(res['message']?.toString() ?? 'Đổi mật khẩu thất bại!', isError: true);
    }
  }

  void _showToast(String msg, {bool isError = false}) {
    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg, style: const TextStyle(fontWeight: FontWeight.w700)),
        backgroundColor: isError ? const Color(0xFFDC2626) : const Color(0xFF047857),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  Widget _buildGenderOption({
    required String label,
    required IconData icon,
    required bool value,
  }) {
    final isSelected = _gender == value;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _gender = value),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 12),
          decoration: BoxDecoration(
            color: isSelected ? _primaryBlue.withValues(alpha: 0.1) : const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: isSelected ? _primaryBlue : const Color(0xFFE2E8F0),
              width: isSelected ? 1.5 : 1,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 19,
                color: isSelected ? _primaryBlue : _textSecondary,
              ),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontSize: 13.5,
                  fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
                  color: isSelected ? _primaryBlue : _textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    final user = AuthService.currentUser;
    final userId = user?['id']?.toString() ?? '0000';
    final studentCode = 'HS2026-${userId.padLeft(4, '0')}';
    final classId = user?['classroomId'] ?? user?['classroom_id'];
    final parentPhone = (user?['parentPhone'] ?? user?['parent_phone'])?.toString() ?? 'Chưa cập nhật';

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          Navigator.pop(context, _currentAvatarUrl);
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
            onPressed: () => Navigator.pop(context, _currentAvatarUrl),
          ),
          title: Text(
            'Thông tin & Tài khoản',
            style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
          ),
        ),
        body: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // 1. Khu vực tải ảnh đại diện
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: colors.card,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: colors.border),
                ),
                child: Column(
                  children: [
                    GestureDetector(
                      onTap: _showPickImageOptions,
                      child: Stack(
                        alignment: Alignment.bottomRight,
                        children: [
                          Container(
                            width: 84,
                            height: 84,
                            decoration: const BoxDecoration(
                              shape: BoxShape.circle,
                              gradient: LinearGradient(
                                colors: [_primaryBlue, _gradientCyan],
                                begin: Alignment.topLeft,
                                end: Alignment.bottomRight,
                              ),
                            ),
                            child: ClipOval(
                              child: _pickedLocalImage != null
                                  ? Image.file(_pickedLocalImage!, fit: BoxFit.cover)
                                  : (_currentAvatarUrl != null && _currentAvatarUrl!.isNotEmpty
                                  ? Image.network(
                                _currentAvatarUrl!,
                                fit: BoxFit.cover,
                                errorBuilder: (_, __, ___) => const Icon(
                                  Icons.person_rounded,
                                  color: Colors.white,
                                  size: 42,
                                ),
                              )
                                  : const Icon(
                                Icons.person_rounded,
                                color: Colors.white,
                                size: 42,
                              )),
                            ),
                          ),
                          if (_isUploadingAvatar)
                            const Positioned.fill(
                              child: CircleAvatar(
                                backgroundColor: Colors.black45,
                                child: SizedBox(
                                  width: 24,
                                  height: 24,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2.5,
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                            ),
                          Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: _primaryBlue,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                            ),
                            child: const Icon(Icons.camera_alt_rounded, color: Colors.white, size: 14),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      onPressed: _isUploadingAvatar ? null : _showPickImageOptions,
                      icon: const Icon(Icons.upload_rounded, size: 18, color: _primaryBlue),
                      label: Text(
                        _isUploadingAvatar ? 'Đang tải ảnh lên...' : 'Tải ảnh đại diện từ máy',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: _primaryBlue,
                        ),
                      ),
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
                        side: BorderSide(color: _primaryBlue.withValues(alpha: 0.35)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // 2. Khu vực Thông tin cá nhân
              Text(
                'Thông tin cá nhân',
                style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
              ),
              const SizedBox(height: 10),

              if (widget.isSchoolStudent) ...[
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: colors.card,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: colors.border),
                  ),
                  child: Column(
                    children: [
                      _buildInfoRow(Icons.badge_rounded, 'Mã học sinh', studentCode),
                      Divider(height: 20, color: colors.border),
                      _buildInfoRow(Icons.person_rounded, 'Họ và tên', widget.studentName),
                      Divider(height: 20, color: colors.border),
                      _buildInfoRow(
                        Icons.email_rounded,
                        'Gmail',
                        _currentEmail.isNotEmpty ? _currentEmail : 'Chưa cập nhật',
                      ),
                      Divider(height: 20, color: colors.border),
                      _buildInfoRow(
                        Icons.class_rounded,
                        'Lớp',
                        classId != null ? 'Lớp ID: $classId' : 'Chưa xếp lớp',
                      ),
                      Divider(height: 20, color: colors.border),
                      _buildInfoRow(Icons.phone_rounded, 'SĐT phụ huynh', parentPhone),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFFBEB),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFFDE68A)),
                        ),
                        child: const Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(Icons.info_outline_rounded, size: 18, color: Color(0xFFD97706)),
                            SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Tài khoản do nhà trường cấp không thể tự chỉnh sửa thông tin cá nhân. Nếu có sai sót, vui lòng liên hệ giáo viên chủ nhiệm hoặc quản trị viên nhà trường.',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: Color(0xFF92400E),
                                  height: 1.35,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ] else ...[
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: colors.card,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: colors.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _buildEditableField(
                        controller: _nameCtrl,
                        label: 'Họ và tên',
                        icon: Icons.person_outline_rounded,
                      ),
                      const SizedBox(height: 12),
                      TextField(
                        controller: _emailCtrl,
                        enabled: false,
                        style: const TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          color: _textSecondary,
                        ),
                        decoration: InputDecoration(
                          labelText: 'Gmail (Cố định, không thể thay đổi)',
                          labelStyle: const TextStyle(fontSize: 12.5, color: _textSecondary),
                          prefixIcon: const Icon(Icons.lock_outline_rounded, size: 19, color: _textSecondary),
                          filled: true,
                          fillColor: const Color(0xFFF1F5F9),
                          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(14),
                            borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      _buildEditableField(
                        controller: _phoneCtrl,
                        label: 'Số điện thoại',
                        icon: Icons.phone_android_rounded,
                        keyboardType: TextInputType.phone,
                      ),
                      const SizedBox(height: 12),
                      GestureDetector(
                        onTap: _pickDobDate,
                        child: AbsorbPointer(
                          child: _buildEditableField(
                            controller: _dobCtrl,
                            label: 'Ngày sinh (YYYY-MM-DD)',
                            icon: Icons.cake_outlined,
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Padding(
                        padding: EdgeInsets.only(left: 2, bottom: 6),
                        child: Text(
                          'Giới tính',
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: _textSecondary,
                          ),
                        ),
                      ),
                      Row(
                        children: [
                          _buildGenderOption(
                            label: 'Nam',
                            icon: Icons.male_rounded,
                            value: true,
                          ),
                          const SizedBox(width: 12),
                          _buildGenderOption(
                            label: 'Nữ',
                            icon: Icons.female_rounded,
                            value: false,
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: _isSavingProfile ? null : _handleSavePersonalInfo,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: _primaryBlue,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                          elevation: 0,
                        ),
                        child: Text(
                          _isSavingProfile ? 'Đang lưu...' : 'Lưu thông tin cá nhân',
                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 20),

              // 3. Khu vực đổi mật khẩu
              Text(
                'Đổi mật khẩu',
                style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: colors.textPrimary),
              ),
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: colors.card,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: colors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _buildPasswordField(
                      controller: _oldPassCtrl,
                      label: 'Mật khẩu hiện tại',
                      obscure: _obscureOld,
                      onToggle: () => setState(() => _obscureOld = !_obscureOld),
                    ),
                    const SizedBox(height: 12),
                    _buildPasswordField(
                      controller: _newPassCtrl,
                      label: 'Mật khẩu mới (tối thiểu 6 ký tự)',
                      obscure: _obscureNew,
                      onToggle: () => setState(() => _obscureNew = !_obscureNew),
                    ),
                    const SizedBox(height: 12),
                    _buildPasswordField(
                      controller: _confirmPassCtrl,
                      label: 'Nhập lại mật khẩu mới',
                      obscure: _obscureConfirm,
                      onToggle: () => setState(() => _obscureConfirm = !_obscureConfirm),
                    ),
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: _isChangingPassword ? null : _handleSavePassword,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _primaryBlue,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        elevation: 0,
                      ),
                      child: Text(
                        _isChangingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu',
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildEditableField({
    required TextEditingController controller,
    required String label,
    required IconData icon,
    TextInputType? keyboardType,
  }) {
    final colors = AppThemeColors.of(context);
    return TextField(
      controller: controller,
      keyboardType: keyboardType,
      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: colors.textPrimary),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: TextStyle(fontSize: 13, color: colors.textSecondary),
        prefixIcon: Icon(icon, size: 20, color: _primaryBlue),
        filled: true,
        fillColor: colors.subCard,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: colors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: colors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: _primaryBlue, width: 1.4),
        ),
      ),
    );
  }

  Widget _buildInfoRow(IconData icon, String label, String value) {
    final colors = AppThemeColors.of(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 18, color: _primaryBlue),
        const SizedBox(width: 10),
        SizedBox(
          width: 112,
          child: Text(
            label,
            style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: colors.textSecondary),
          ),
        ),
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

  Widget _buildPasswordField({
    required TextEditingController controller,
    required String label,
    required bool obscure,
    required VoidCallback onToggle,
  }) {
    final colors = AppThemeColors.of(context);
    return TextField(
      controller: controller,
      obscureText: obscure,
      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: colors.textPrimary),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: TextStyle(fontSize: 13, color: colors.textSecondary),
        filled: true,
        fillColor: colors.subCard,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: colors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: colors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: _primaryBlue, width: 1.4),
        ),
        suffixIcon: IconButton(
          icon: Icon(
            obscure ? Icons.visibility_off_rounded : Icons.visibility_rounded,
            size: 20,
            color: _textSecondary,
          ),
          onPressed: onToggle,
        ),
      ),
    );
  }
}