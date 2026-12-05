import 'package:flutter/cupertino.dart';
import 'package:go_router/go_router.dart';
import 'package:liquid_glass_widgets/liquid_glass_widgets.dart';

class AppShell extends StatelessWidget {
  const AppShell({required this.location, required this.child, super.key});

  final String location;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final index = location.startsWith('/profile') ? 1 : 0;
    return GlassScaffold(
      backgroundColor: const Color(0xFF1A120E),
      bottomBar: GlassTabBar.bottom(
        selectedIndex: index,
        onTabSelected: (value) => context.go(value == 0 ? '/' : '/profile'),
        tabs: const [
          GlassTab(icon: Icon(CupertinoIcons.square_grid_2x2), label: '游戏库'),
          GlassTab(icon: Icon(CupertinoIcons.person), label: '我的'),
        ],
      ),
      body: SafeArea(bottom: false, child: child),
    );
  }
}
