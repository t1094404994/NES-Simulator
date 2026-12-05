import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class ForbiddenPage extends StatelessWidget {
  const ForbiddenPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('无权限')),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('只有管理员可以进入后台'),
            const SizedBox(height: 16),
            FilledButton(onPressed: () => context.go('/'), child: const Text('返回游戏库')),
          ],
        ),
      ),
    );
  }
}
