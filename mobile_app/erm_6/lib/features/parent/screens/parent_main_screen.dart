import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/services/family_service.dart';
import '../../../core/services/realtime_service.dart';
import '../widgets/child_selector_sheet.dart';
import 'child_progress_screen.dart';
import 'parent_dashboard_screen.dart';
import 'parent_profile_screen.dart';

class ParentMainScreen extends StatefulWidget {
  final String phoneNumber;

  const ParentMainScreen({
    super.key,
    this.phoneNumber = '',
  });

  @override
  State<ParentMainScreen> createState() => _ParentMainScreenState();
}

class _ParentMainScreenState extends State<ParentMainScreen> {
  static const Color _primaryBlue = Color(0xFF1D54E8);
  static const Color _gradientCyan = Color(0xFF02A9D8);
  static const Color _textPrimary = Color(0xFF0F172A);
  static const Color _textSecondary = Color(0xFF64748B);

  int _currentIndex = 0;
  int _selectedChildIndex = 0;
  bool _isLoadingChildren = true;
  String? _errorMessage;
  List<ChildInfo> _childrenList = [];
  VoidCallback? _unsubRealtime;

  @override
  void initState() {
    super.initState();
    _loadLinkedChildren();
    RealtimeService.ensureConnected();
    _unsubRealtime = RealtimeService.subscribe(
      ['family', 'users', 'classes', 'profile'],
      () => _loadLinkedChildren(silent: true),
    );
  }

  @override
  void dispose() {
    _unsubRealtime?.call();
    super.dispose();
  }

  Future<void> _loadLinkedChildren({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _isLoadingChildren = true;
        _errorMessage = null;
      });
    }

    final res = await FamilyService.getMyChildren();
    if (!mounted) return;

    if (res['success'] == true) {
      final rawList = res['data'] is List ? res['data'] as List : <dynamic>[];
      final List<ChildInfo> parsed = [];
      for (final item in rawList) {
        if (item is Map<String, dynamic>) {
          parsed.add(ChildInfo.fromLinkJson(item));
        }
      }

      setState(() {
        _childrenList = parsed;
        if (_selectedChildIndex >= _childrenList.length) {
          _selectedChildIndex = 0;
        }
        _errorMessage = null;
        _isLoadingChildren = false;
      });
    } else if (!silent) {
      setState(() {
        _errorMessage = res['message']?.toString() ?? 'Không tải được danh sách học sinh';
        _isLoadingChildren = false;
      });
    }
  }

  void _openChildSwitcher() {
    if (_childrenList.isEmpty) return;
    showChildSelectorSheet(
      context: context,
      children: _childrenList,
      selectedIndex: _selectedChildIndex,
      onSelect: (int newIndex) {
        setState(() {
          _selectedChildIndex = newIndex;
        });
      },
    );
  }

  Widget _buildEmptyOrLoadingState() {
    if (_isLoadingChildren) {
      return const Center(
        child: CircularProgressIndicator(color: _primaryBlue),
      );
    }

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: _primaryBlue.withValues(alpha: 0.08),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.family_restroom_rounded, size: 42, color: _primaryBlue),
            ),
            const SizedBox(height: 16),
            Text(
              _errorMessage ?? 'Chưa có học sinh liên kết',
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w900,
                color: _textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Tài khoản của bạn hiện chưa được nhà trường liên kết với hồ sơ học sinh nào. Vui lòng liên hệ Quản trị viên để kích hoạt.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: _textSecondary, height: 1.45),
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: _loadLinkedChildren,
              icon: const Icon(Icons.refresh_rounded, size: 18),
              label: const Text('Tải lại dữ liệu', style: TextStyle(fontWeight: FontWeight.w800)),
              style: ElevatedButton.styleFrom(
                backgroundColor: _primaryBlue,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppThemeColors.of(context);
    final bool hasChildren = _childrenList.isNotEmpty;
    final ChildInfo? activeChild = hasChildren ? _childrenList[_selectedChildIndex] : null;

    final List<Widget> pages = [
      hasChildren
          ? RefreshIndicator(
        onRefresh: _loadLinkedChildren,
        child: ParentDashboardScreen(
          activeChild: activeChild!,
          totalChildren: _childrenList.length,
          onSwitchChild: _openChildSwitcher,
        ),
      )
          : _buildEmptyOrLoadingState(),
      hasChildren
          ? ChildProgressScreen(activeChild: activeChild!)
          : _buildEmptyOrLoadingState(),
      ParentProfileScreen(
        phoneNumber: widget.phoneNumber,
        childrenList: _childrenList,
        selectedChildIndex: _selectedChildIndex,
        onSelectChild: (dynamic index) {
          setState(() => _selectedChildIndex = index as int);
        },
      ),
    ];

    return Scaffold(
      backgroundColor: colors.background,
      appBar: AppBar(
        backgroundColor: colors.card,
        elevation: 0,
        scrolledUnderElevation: 0,
        automaticallyImplyLeading: false,
        title: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [_primaryBlue, _gradientCyan],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(Icons.family_restroom_rounded, color: Colors.white, size: 20),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Cổng Phụ huynh ERM-6',
                    style: TextStyle(
                      fontSize: 15.5,
                      fontWeight: FontWeight.w900,
                      color: colors.textPrimary,
                    ),
                  ),
                  Text(
                    activeChild != null
                        ? 'Đang xem: ${activeChild.name}'
                        : 'Chưa liên kết học sinh',
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: _primaryBlue,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      body: IndexedStack(
        index: _currentIndex,
        children: pages,
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: colors.border)),
        ),
        child: BottomNavigationBar(
          currentIndex: _currentIndex,
          onTap: (index) => setState(() => _currentIndex = index),
          backgroundColor: colors.card,
          type: BottomNavigationBarType.fixed,
          selectedItemColor: _primaryBlue,
          unselectedItemColor: colors.textMuted,
          selectedLabelStyle: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800),
          unselectedLabelStyle: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
          elevation: 0,
          items: const [
            BottomNavigationBarItem(
              icon: Icon(Icons.dashboard_outlined),
              activeIcon: Icon(Icons.dashboard_rounded),
              label: 'Tổng quan',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.route_outlined),
              activeIcon: Icon(Icons.route_rounded),
              label: 'Lộ trình',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.person_outline_rounded),
              activeIcon: Icon(Icons.person_rounded),
              label: 'Tài khoản',
            ),
          ],
        ),
      ),
    );
  }
}