import 'package:flutter/material.dart';

class AppColors {
  // Brand Primary (Blue tone matching Tinkercad / Enterprise Edu)
  static const Color primary = Color(0xFF0284C7); // Sky 600
  static const Color primaryDark = Color(0xFF0369A1); // Sky 700
  static const Color primaryLight = Color(0xFFE0F2FE); // Sky 100

  // Brand Secondary & Accent
  static const Color success = Color(0xFF10B981); // Emerald 500 (Green for Students in Class)
  static const Color successDark = Color(0xFF059669);
  static const Color warning = Color(0xFFF59E0B); // Amber 500
  static const Color error = Color(0xFFEF4444); // Red 500

  // Neutral Slate & Backgrounds
  static const Color background = Color(0xFFF8FAFC); // Slate 50
  static const Color card = Colors.white;
  static const Color border = Color(0xFFE2E8F0); // Slate 200
  static const Color borderLight = Color(0xFFF1F5F9);

  // Text Colors
  static const Color textPrimary = Color(0xFF0F172A); // Slate 900
  static const Color textSecondary = Color(0xFF475569); // Slate 600
  static const Color textMuted = Color(0xFF94A3B8); // Slate 400

  // Role Badges
  static const Color studentBadge = Color(0xFF059669);
  static const Color parentBadge = Color(0xFF0284C7);
  static const Color personalBadge = Color(0xFF7C3AED);
}

class AppThemeColors {
  final bool isDark;
  final Color background;
  final Color card;
  final Color subCard;
  final Color border;
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;

  const AppThemeColors._({
    required this.isDark,
    required this.background,
    required this.card,
    required this.subCard,
    required this.border,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
  });

  static AppThemeColors of(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    if (isDark) {
      return const AppThemeColors._(
        isDark: true,
        background: Color(0xFF0B1120),
        card: Color(0xFF0F172A),
        subCard: Color(0xFF1E293B),
        border: Color(0xFF334155),
        textPrimary: Color(0xFFF8FAFC),
        textSecondary: Color(0xFF94A3B8),
        textMuted: Color(0xFF64748B),
      );
    }
    return const AppThemeColors._(
      isDark: false,
      background: Color(0xFFF8FAFC),
      card: Colors.white,
      subCard: Color(0xFFF1F5F9),
      border: Color(0xFFE2E8F0),
      textPrimary: Color(0xFF0F172A),
      textSecondary: Color(0xFF64748B),
      textMuted: Color(0xFF94A3B8),
    );
  }
}

