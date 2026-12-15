import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/models/user_role.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/widgets/app_toast.dart';
import 'forgot_password_screen.dart';
import 'register_screen.dart';
import '../../parent/screens/parent_main_screen.dart';
import '../../student/screens/student_main_screen.dart';

class LoginScreen extends StatefulWidget {
  final UserRole initialRole;

  const LoginScreen({super.key, required this.initialRole});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  final _formKey = GlobalKey<FormState>();

  // Controller cho Học sinh & Cá nhân (Gmail + Mật khẩu)
  final _gmailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscurePassword = true;

  // Controller & State cho Phụ huynh (SĐT + OTP)
  final _phoneController = TextEditingController();
  final _otpController = TextEditingController();
  bool _otpSent = false;
  int _resendSeconds = 0;
  Timer? _timer;

  bool _isLoading = false;

  @override
  void dispose() {
    _gmailController.dispose();
    _passwordController.dispose();
    _phoneController.dispose();
    _otpController.dispose();
    _timer?.cancel();
    super.dispose();
  }

  void _startResendCountdown() {
    _timer?.cancel();
    setState(() => _resendSeconds = 60);
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_resendSeconds <= 1) {
        timer.cancel();
        setState(() => _resendSeconds = 0);
      } else {
        setState(() => _resendSeconds--);
      }
    });
  }

  /// Phụ huynh: Gọi API gửi OTP về SĐT
  Future<void> _handleSendOtp() async {
    final phone = _phoneController.text.trim();
    if (phone.length < 9) {
      AppToast.show(context, 'Vui lòng nhập số điện thoại hợp lệ', type: ToastType.warning);
      return;
    }

    setState(() => _isLoading = true);
    final res = await AuthService.sendParentOtp(phoneNumber: phone);
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (res['success'] == true) {
      setState(() => _otpSent = true);
      _startResendCountdown();
      AppToast.show(context, res['message'] ?? 'Đã gửi mã OTP đến số $phone', type: ToastType.success);
    } else {
      AppToast.show(context, res['message'] ?? 'Gửi OTP thất bại', type: ToastType.error);
    }
  }

  /// Xử lý đăng nhập thật cho cả Phụ huynh và Học sinh (Tại trường / Cá nhân)
  Future<void> _handleLogin() async {
    if (_isLoading) return;

    // 1. Luồng Phụ huynh (SĐT + OTP)
    if (widget.initialRole == UserRole.parent) {
      if (!_otpSent) {
        await _handleSendOtp();
        return;
      }
      final otp = _otpController.text.trim();
      if (otp.length < 4) {
        AppToast.show(context, 'Vui lòng nhập đầy đủ mã OTP', type: ToastType.warning);
        return;
      }

      setState(() => _isLoading = true);
      final res = await AuthService.verifyParentOtp(
        phoneNumber: _phoneController.text.trim(),
        otp: otp,
      );
      if (!mounted) return;
      setState(() => _isLoading = false);

      if (res['success'] == true) {
        AppToast.show(context, 'Đăng nhập phụ huynh thành công!', type: ToastType.success);
        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute(builder: (_) => const ParentMainScreen()),
              (route) => false,
        );
      } else {
        AppToast.show(context, res['message'] ?? 'Mã OTP không chính xác', type: ToastType.error);
      }
      return;
    }

    // 2. Luồng Học sinh tại trường & Học sinh cá nhân (Email + Mật khẩu)
    if (!_formKey.currentState!.validate()) return;
    final loginType = widget.initialRole == UserRole.studentSchool ? 'school' : 'personal';

    setState(() => _isLoading = true);
    final res = await AuthService.loginWithEmail(
      email: _gmailController.text.trim(),
      password: _passwordController.text,
      loginType: loginType,
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (res['success'] == true) {
      final payload = res['data'] is Map<String, dynamic> ? res['data'] : {};
      final user = payload['user'] is Map<String, dynamic> ? payload['user'] : {};
      final fullName = (user['fullName'] ?? user['fullname'] ?? user['full_name'] ?? 'Học sinh').toString();

      // Kiểm tra role và classroomId từ Backend trả về
      final roleId = int.tryParse((user['roleId'] ?? user['role_id'] ?? '3').toString()) ?? 3;
      if (roleId != 3) {
        await AuthService.logout();
        if (!mounted) return;
        AppToast.show(context, 'Tài khoản này không phải tài khoản Học sinh.', type: ToastType.error);
        return;
      }

      final classroomId = user['classroomId'] ?? user['classroom_id'];
      final isSchoolInDb = classroomId != null;

      // 1. Chọn mục "Tài khoản cá nhân" nhưng tài khoản lại thuộc lớp học tại trường -> Chặn
      if (widget.initialRole == UserRole.studentPersonal && isSchoolInDb) {
        await AuthService.logout();
        if (!mounted) return;
        AppToast.show(
          context,
          'Đây là tài khoản học sinh tại trường. Vui lòng chọn mục "Học sinh trường học" để đăng nhập.',
          type: ToastType.warning,
        );
        return;
      }

      // 2. Chọn mục "Học sinh trường học" nhưng tài khoản là tự do (chưa có lớp) -> Chặn
      if (widget.initialRole == UserRole.studentSchool && !isSchoolInDb) {
        await AuthService.logout();
        if (!mounted) return;
        AppToast.show(
          context,
          'Đây là tài khoản cá nhân. Vui lòng chọn mục "Tài khoản cá nhân" để đăng nhập.',
          type: ToastType.warning,
        );
        return;
      }

      AppToast.show(context, 'Chào mừng $fullName!', type: ToastType.success);
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(
          builder: (_) => StudentMainScreen(
            studentName: fullName,
            isSchoolStudent: isSchoolInDb,
          ),
        ),
            (route) => false,
      );
    } else {
      AppToast.show(context, res['message'] ?? 'Sai tài khoản hoặc mật khẩu', type: ToastType.error);
    }
  }

  /// Xử lý đăng nhập bằng Google cho Học sinh cá nhân
  Future<void> _handleGoogleLogin() async {
    if (_isLoading) return;
    setState(() => _isLoading = true);

    final res = await AuthService.loginWithGoogle();
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (res['success'] == true) {
      final payload = res['data'] is Map<String, dynamic> ? res['data'] : {};
      final user = payload['user'] is Map<String, dynamic> ? payload['user'] : {};
      final fullName = (user['fullName'] ?? user['fullname'] ?? user['full_name'] ?? 'Học sinh').toString();

      AppToast.show(context, 'Chào mừng $fullName!', type: ToastType.success);
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(
          builder: (_) => StudentMainScreen(
            studentName: fullName,
            isSchoolStudent: false,
          ),
        ),
            (route) => false,
      );
    } else {
      AppToast.show(context, res['message'] ?? 'Đăng nhập Google thất bại', type: ToastType.error);
    }
  }

  IconData get _roleIcon {
    switch (widget.initialRole) {
      case UserRole.studentSchool:
        return Icons.school_rounded;
      case UserRole.parent:
        return Icons.family_restroom_rounded;
      case UserRole.studentPersonal:
        return Icons.person_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    final isParent = widget.initialRole == UserRole.parent;
    final isPersonal = widget.initialRole == UserRole.studentPersonal;

    return Scaffold(
      backgroundColor: colors.background,
      appBar: AppBar(
        backgroundColor: colors.background,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, color: colors.textPrimary, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Column(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(20),
                        child: Image.asset(
                          'assets/images/logo.png',
                          width: 68,
                          height: 68,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Container(
                            width: 68,
                            height: 68,
                            decoration: BoxDecoration(
                              gradient: const LinearGradient(
                                colors: [_primaryBlue, _gradientCyan],
                              ),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: const Icon(Icons.auto_stories_rounded, color: Colors.white, size: 34),
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: _primaryBlue.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(_roleIcon, size: 15, color: _primaryBlue),
                            const SizedBox(width: 6),
                            Text(
                              widget.initialRole.displayName,
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: _primaryBlue,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      Text(
                        'Đăng nhập',
                        style: TextStyle(
                          fontSize: 26,
                          fontWeight: FontWeight.w900,
                          color: colors.textPrimary,
                          letterSpacing: -0.5,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 28),

                if (isParent)
                  _buildParentOtpForm()
                else
                  _buildGmailPasswordForm(),

                const SizedBox(height: 22),

                // Nút hành động chính (có vòng xoay loading khi gọi API)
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
                    onPressed: _isLoading ? null : _handleLogin,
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
                    child: _isLoading
                        ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                    )
                        : Text(
                      isParent
                          ? (_otpSent ? 'XÁC NHẬN ĐĂNG NHẬP' : 'NHẬN MÃ OTP')
                          : 'ĐĂNG NHẬP',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ),
                ),

                if (isPersonal) ...[
                  const SizedBox(height: 22),
                  Row(
                    children: [
                      Expanded(child: Divider(color: colors.border)),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        child: Text(
                          'HOẶC',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: colors.textMuted,
                            letterSpacing: 0.8,
                          ),
                        ),
                      ),
                      Expanded(child: Divider(color: colors.border)),
                    ],
                  ),
                  const SizedBox(height: 20),

                  OutlinedButton(
                    onPressed: _isLoading ? null : _handleGoogleLogin,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: colors.textPrimary,
                      backgroundColor: colors.card,
                      side: BorderSide(color: colors.border, width: 1.5),
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const _GoogleLogo(size: 20),
                        const SizedBox(width: 10),
                        Text(
                          'ĐĂNG NHẬP BẰNG GOOGLE',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            color: colors.textPrimary,
                            letterSpacing: 0.3,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),

                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        'Bạn chưa có tài khoản? ',
                        style: TextStyle(fontSize: 13, color: colors.textSecondary),
                      ),
                      GestureDetector(
                        onTap: () {
                          Navigator.pushReplacement(
                            context,
                            MaterialPageRoute(builder: (_) => const RegisterScreen()),
                          );
                        },
                        child: const Text(
                          'Đăng ký ngay',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            color: _primaryBlue,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildGmailPasswordForm() {
    final colors = AppThemeColors.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Gmail',
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: colors.textPrimary),
        ),
        const SizedBox(height: 8),
        TextFormField(
          controller: _gmailController,
          keyboardType: TextInputType.emailAddress,
          decoration: _inputDecoration(
            hint: 'Nhập địa chỉ Gmail...',
            icon: Icons.email_outlined,
          ),
          validator: (val) {
            if (val == null || val.trim().isEmpty) return 'Vui lòng nhập Gmail';
            if (!val.contains('@')) return 'Địa chỉ Gmail không hợp lệ';
            return null;
          },
        ),
        const SizedBox(height: 16),

        Text(
          'Mật khẩu',
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: colors.textPrimary),
        ),
        const SizedBox(height: 8),
        TextFormField(
          controller: _passwordController,
          obscureText: _obscurePassword,
          decoration: _inputDecoration(
            hint: 'Nhập mật khẩu...',
            icon: Icons.lock_outline_rounded,
            suffixIcon: IconButton(
              icon: Icon(
                _obscurePassword ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                color: const Color(0xFF94A3B8),
                size: 20,
              ),
              onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
            ),
          ),
          validator: (val) =>
          (val == null || val.length < 6) ? 'Mật khẩu tối thiểu 6 ký tự' : null,
        ),

        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const ForgotPasswordScreen()),
              );
            },
            style: TextButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
            ),
            child: const Text(
              'Quên mật khẩu?',
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                color: _primaryBlue,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildParentOtpForm() {
    final colors = AppThemeColors.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Số điện thoại',
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: colors.textPrimary),
        ),
        const SizedBox(height: 8),
        TextFormField(
          controller: _phoneController,
          keyboardType: TextInputType.phone,
          enabled: !_otpSent,
          decoration: _inputDecoration(
            hint: 'Nhập số điện thoại...',
            icon: Icons.phone_android_rounded,
            suffixIcon: _otpSent
                ? TextButton(
              onPressed: () {
                _timer?.cancel();
                setState(() {
                  _otpSent = false;
                  _otpController.clear();
                });
              },
              child: const Text(
                'Đổi SĐT',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: _primaryBlue,
                ),
              ),
            )
                : null,
          ),
        ),

        if (_otpSent) ...[
          const SizedBox(height: 18),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Mã xác thực OTP (6 số)',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: colors.textPrimary),
              ),
              GestureDetector(
                onTap: _resendSeconds == 0 ? _handleSendOtp : null,
                child: Text(
                  _resendSeconds > 0 ? 'Gửi lại sau ${_resendSeconds}s' : 'Gửi lại mã',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    color: _resendSeconds > 0 ? _textSecondary : _primaryBlue,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          TextFormField(
            controller: _otpController,
            keyboardType: TextInputType.number,
            maxLength: 6,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w900,
              letterSpacing: 8,
              color: colors.textPrimary,
            ),
            decoration: _inputDecoration(
              hint: '••••••',
              icon: Icons.verified_user_outlined,
            ).copyWith(counterText: ''),
          ),
        ],
      ],
    );
  }

  InputDecoration _inputDecoration({
    required String hint,
    required IconData icon,
    Widget? suffixIcon,
  }) {
    final colors = AppThemeColors.of(context);
    return InputDecoration(
      hintText: hint,
      hintStyle: TextStyle(fontSize: 13, color: colors.textMuted, letterSpacing: 0),
      prefixIcon: Icon(icon, color: colors.textMuted, size: 20),
      suffixIcon: suffixIcon,
      filled: true,
      fillColor: colors.card,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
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
        borderSide: const BorderSide(color: _primaryBlue, width: 1.5),
      ),
    );
  }
}

class _GoogleLogo extends StatelessWidget {
  final double size;
  const _GoogleLogo({this.size = 20});

  @override
  Widget build(BuildContext context) {
    return CustomPaint(size: Size(size, size), painter: _GoogleLogoPainter());
  }
}

class _GoogleLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final double w = size.width;
    final double h = size.height;
    final double strokeWidth = w * 0.2;
    final Rect rect = Rect.fromLTWH(
      strokeWidth / 2,
      strokeWidth / 2,
      w - strokeWidth,
      h - strokeWidth,
    );

    final Paint paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.butt;

    paint.color = const Color(0xFFEA4335);
    canvas.drawArc(rect, -2.4, 1.75, false, paint);
    paint.color = const Color(0xFFFBBC05);
    canvas.drawArc(rect, 2.35, 1.55, false, paint);
    paint.color = const Color(0xFF34A853);
    canvas.drawArc(rect, 0.78, 1.6, false, paint);
    paint.color = const Color(0xFF4285F4);
    canvas.drawArc(rect, -0.05, 0.88, false, paint);

    final Paint barPaint = Paint()
      ..color = const Color(0xFF4285F4)
      ..style = PaintingStyle.fill;
    canvas.drawRect(
      Rect.fromLTWH(w * 0.5, h * 0.41, w * 0.48, strokeWidth),
      barPaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}