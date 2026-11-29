import 'package:flutter/material.dart';
import '../../../core/services/user_service.dart';

class ParentEditProfileScreen extends StatefulWidget {
  final String initialFullName;
  final String initialRelation;
  final String phoneNumber;
  final String? avatarUrl;

  const ParentEditProfileScreen({
    super.key,
    required this.initialFullName,
    required this.initialRelation,
    required this.phoneNumber,
    this.avatarUrl,
  });

  @override
  State<ParentEditProfileScreen> createState() => _ParentEditProfileScreenState();
}

class _ParentEditProfileScreenState extends State<ParentEditProfileScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameController;

  final List<String> _relationOptions = const [
    'Cha',
    'Mẹ',
    'Ông',
    'Bà',
    'Anh',
    'Chị',
    'Người giám hộ',
  ];

  late String _selectedRelation;
  bool _isSaving = false;

  @override
  void initState() {
    super.initState();
    _nameController = TextEditingController(text: widget.initialFullName);
    if (_relationOptions.contains(widget.initialRelation)) {
      _selectedRelation = widget.initialRelation;
    } else {
      _selectedRelation = _relationOptions.first;
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }

  Future<void> _handleSave() async {
    if (_isSaving) return;
    if (!_formKey.currentState!.validate()) return;

    final newName = _nameController.text.trim();
    setState(() => _isSaving = true);

    final res = await UserService.updateMyProfile(fullName: newName);
    if (!mounted) return;
    setState(() => _isSaving = false);

    if (res['success'] == true) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Cập nhật thông tin phụ huynh thành công!'),
          backgroundColor: Color(0xFF047857),
        ),
      );
      Navigator.pop(context, {
        'fullName': newName,
        'relation': _selectedRelation,
      });
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res['message']?.toString() ?? 'Cập nhật thất bại!'),
          backgroundColor: const Color(0xFFDC2626),
        ),
      );
    }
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
          onPressed: () => Navigator.pop(context),
        ),
        title: const Text(
          'Chỉnh sửa thông tin cá nhân',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: _textPrimary),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 84,
                    height: 84,
                    decoration: BoxDecoration(
                      color: _primaryBlue.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(color: _primaryBlue.withValues(alpha: 0.2), width: 1.5),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(22),
                      child: (widget.avatarUrl != null && widget.avatarUrl!.isNotEmpty)
                          ? Image.network(
                        widget.avatarUrl!,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => const Icon(
                          Icons.family_restroom_rounded,
                          color: _primaryBlue,
                          size: 42,
                        ),
                      )
                          : const Icon(Icons.family_restroom_rounded, color: _primaryBlue, size: 42),
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _buildLabel('Họ và tên phụ huynh'),
                      const SizedBox(height: 8),
                      TextFormField(
                        controller: _nameController,
                        decoration: _inputDecoration(
                          hint: 'Nhập họ và tên...',
                          icon: Icons.person_outline_rounded,
                        ),
                        validator: (val) =>
                        (val == null || val.trim().isEmpty) ? 'Vui lòng nhập họ và tên' : null,
                      ),
                      const SizedBox(height: 16),

                      _buildLabel('Số điện thoại (Tài khoản đăng nhập)'),
                      const SizedBox(height: 8),
                      TextFormField(
                        initialValue: widget.phoneNumber,
                        enabled: false,
                        decoration: _inputDecoration(
                          hint: '',
                          icon: Icons.phone_android_rounded,
                        ).copyWith(
                          fillColor: const Color(0xFFF1F5F9),
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Số điện thoại dùng để đăng nhập OTP và định danh phụ huynh, không thể tự thay đổi.',
                        style: TextStyle(fontSize: 11.5, color: _textSecondary),
                      ),
                      const SizedBox(height: 16),

                      _buildLabel('Mối quan hệ với học sinh'),
                      const SizedBox(height: 8),
                      DropdownButtonFormField<String>(
                        value: _selectedRelation,
                        icon: const Icon(Icons.keyboard_arrow_down_rounded, color: _textSecondary),
                        dropdownColor: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        decoration: _inputDecoration(
                          hint: 'Chọn mối quan hệ...',
                          icon: Icons.family_restroom_rounded,
                        ),
                        items: _relationOptions.map((label) {
                          return DropdownMenuItem<String>(
                            value: label,
                            child: Text(
                              label,
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                                color: _textPrimary,
                              ),
                            ),
                          );
                        }).toList(),
                        onChanged: (val) {
                          if (val != null) {
                            setState(() => _selectedRelation = val);
                          }
                        },
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),

                Container(
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [_primaryBlue, _gradientCyan],
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                    ),
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(
                        color: _primaryBlue.withValues(alpha: 0.25),
                        blurRadius: 12,
                        offset: const Offset(0, 5),
                      ),
                    ],
                  ),
                  child: ElevatedButton(
                    onPressed: _isSaving ? null : _handleSave,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.transparent,
                      disabledBackgroundColor: Colors.transparent,
                      shadowColor: Colors.transparent,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    child: _isSaving
                        ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                    )
                        : const Text(
                      'LƯU THAY ĐỔI',
                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, letterSpacing: 0.5),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLabel(String text) {
    return Text(
      text,
      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: _textPrimary),
    );
  }

  InputDecoration _inputDecoration({required String hint, required IconData icon}) {
    return InputDecoration(
      hintText: hint,
      hintStyle: const TextStyle(fontSize: 13, color: Color(0xFF94A3B8)),
      prefixIcon: Icon(icon, size: 20, color: const Color(0xFF94A3B8)),
      filled: true,
      fillColor: const Color(0xFFF8FAFC),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: _primaryBlue, width: 1.5),
      ),
    );
  }
}