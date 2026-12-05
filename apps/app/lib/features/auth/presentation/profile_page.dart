import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:liquid_glass_widgets/liquid_glass_widgets.dart';

import '../../../app/config/app_config.dart';
import '../../../core/network/dio_client.dart';
import '../domain/auth_session.dart';
import 'auth_controller.dart';

class ProfilePage extends ConsumerStatefulWidget {
  const ProfilePage({super.key});

  @override
  ConsumerState<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends ConsumerState<ProfilePage> {
  late final TextEditingController _base;
  String? _baseError;

  @override
  void initState() {
    super.initState();
    _base = TextEditingController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _base.text = ref.read(apiBaseProvider);
    });
  }

  @override
  void dispose() {
    _base.dispose();
    super.dispose();
  }

  Future<void> _saveBase() async {
    final error = validateApiBase(_base.text);
    setState(() => _baseError = error);
    if (error != null) return;
    final auth = ref.read(authControllerProvider).asData?.value;
    if (auth is AuthenticatedSession) {
      await ref.read(authControllerProvider.notifier).logout();
    }
    await ref.read(apiBaseProvider.notifier).update(_base.text);
    if (mounted) {
      setState(() => _base.text = ref.read(apiBaseProvider));
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final session = auth.asData?.value;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
      children: [
        const Text(
          '我的',
          style: TextStyle(fontSize: 32, fontWeight: FontWeight.w700, color: Color(0xFFF3EADF)),
        ),
        const SizedBox(height: 16),
        GlassGroupedSection(
          surfaceStyle: GlassSurfaceStyle.solid,
          header: const Text('账号'),
          children: [
            if (auth.isLoading)
              const Padding(
                padding: EdgeInsets.all(16),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (session is AuthenticatedSession) ...[
              GlassListTile(title: Text(session.email), subtitle: Text(session.role)),
              if (session.isAdmin)
                GlassListTile(
                  title: const Text('管理后台'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/admin'),
                ),
              GlassListTile(
                title: const Text('退出登录'),
                onTap: () => ref.read(authControllerProvider.notifier).logout(),
              ),
            ] else
              GlassListTile(
                title: const Text('游客'),
                subtitle: const Text('登录后可进入管理后台'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => context.push('/login'),
              ),
          ],
        ),
        const SizedBox(height: 20),
        GlassGroupedSection(
          surfaceStyle: GlassSurfaceStyle.solid,
          header: const Text('服务器'),
          footer: const Text('本地联调请填写统一入口，例如 http://127.0.0.1:3000。Android 模拟器访问宿主机用 10.0.2.2。'),
          children: [
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  GlassTextField(controller: _base, placeholder: 'https://www.nes-simulator.com'),
                  if (_baseError != null) ...[
                    const SizedBox(height: 8),
                    Text(_baseError!, style: const TextStyle(color: Color(0xFFFFB4A8))),
                  ],
                  const SizedBox(height: 12),
                  Align(
                    alignment: Alignment.centerRight,
                    child: GlassButton.custom(
                      width: 96,
                      height: 40,
                      shape: const LiquidRoundedRectangle(borderRadius: 20),
                      onTap: _saveBase,
                      child: const Text('保存'),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }
}
