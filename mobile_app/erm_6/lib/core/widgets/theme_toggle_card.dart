import 'package:flutter/material.dart';
import '../theme/theme_controller.dart';

class ThemeToggleCard extends StatelessWidget {
  const ThemeToggleCard({super.key});

  @override
  Widget build(BuildContext context) {
    final isDarkTheme = Theme.of(context).brightness == Brightness.dark;
    final cardColor = isDarkTheme ? const Color(0xFF0F172A) : Colors.white;
    final borderColor = isDarkTheme ? const Color(0xFF334155) : const Color(0xFFE2E8F0);
    final textPrimary = isDarkTheme ? const Color(0xFFF8FAFC) : const Color(0xFF0F172A);
    final textSecondary = isDarkTheme ? const Color(0xFF94A3B8) : const Color(0xFF64748B);
    const accentColor = Color(0xFF1D54E8);

    return ValueListenableBuilder<ThemeMode>(
      valueListenable: ThemeController.themeModeNotifier,
      builder: (context, themeMode, _) {
        final isDark = themeMode == ThemeMode.dark;
        return InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: () => ThemeController.setDarkMode(!isDark),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 12),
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
                    color: (isDark ? const Color(0xFF38BDF8) : accentColor)
                        .withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(
                    isDark ? Icons.dark_mode_rounded : Icons.light_mode_rounded,
                    color: isDark ? const Color(0xFF38BDF8) : accentColor,
                    size: 22,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Giao diện Sáng / Tối',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          color: textPrimary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        isDark ? 'Đang sử dụng chế độ tối' : 'Đang sử dụng chế độ sáng',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                    ],
                  ),
                ),
                Switch.adaptive(
                  value: isDark,
                  activeTrackColor: const Color(0xFF38BDF8),
                  onChanged: (value) => ThemeController.setDarkMode(value),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
