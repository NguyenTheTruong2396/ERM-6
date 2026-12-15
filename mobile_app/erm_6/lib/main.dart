import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'features/auth/screens/role_selection_screen.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  WidgetsBinding.instance.addObserver(_DeepLinkGuard());
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.light,
    ),
  );
  await ThemeController.init();
  runApp(const Erm6App());
}

class _DeepLinkGuard with WidgetsBindingObserver {
  @override
  Future<bool> didPushRouteInformation(RouteInformation routeInformation) async {
    final uri = routeInformation.uri;
    if (uri.scheme == 'erm6' || uri.path == '/oauth') {
      return true;
    }
    return false;
  }
}

class Erm6App extends StatelessWidget {
  const Erm6App({super.key});

  @override
  Widget build(BuildContext context) {
    final snackBarTheme = SnackBarThemeData(
      backgroundColor: const Color(0xFF1D54E8),
      contentTextStyle: const TextStyle(
        color: Colors.white,
        fontSize: 13.5,
        fontWeight: FontWeight.w800,
      ),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
      ),
    );

    return ValueListenableBuilder<ThemeMode>(
      valueListenable: ThemeController.themeModeNotifier,
      builder: (context, themeMode, _) {
        return MaterialApp(
          title: 'ERM-6 Smart Learning Platform',
          debugShowCheckedModeBanner: false,
          themeMode: themeMode,
          theme: AppTheme.lightTheme.copyWith(snackBarTheme: snackBarTheme),
          darkTheme: AppTheme.darkTheme.copyWith(snackBarTheme: snackBarTheme),
          home: const RoleSelectionScreen(),
        );
      },
    );
  }
}