import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../../app/config/app_config.dart';
import '../../../core/network/dio_client.dart';
import '../../auth/domain/auth_session.dart';
import '../../auth/presentation/auth_controller.dart';

class AdminPage extends ConsumerStatefulWidget {
  const AdminPage({super.key});

  @override
  ConsumerState<AdminPage> createState() => _AdminPageState();
}

class _AdminPageState extends ConsumerState<AdminPage> {
  WebViewController? _controller;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _open());
  }

  Future<void> _open() async {
    final session = ref.read(authControllerProvider).asData?.value;
    if (session is! AuthenticatedSession || !session.isAdmin) {
      setState(() => _error = '没有管理权限');
      return;
    }
    final base = ref.read(apiBaseProvider);
    final page = Uri.parse(adminWebUrl(base));
    final cookieHost = Uri.parse(base);
    await WebViewCookieManager().setCookie(
      WebViewCookie(
        name: AppConfig.sessionCookieName,
        value: session.cookie,
        domain: cookieHost.host,
        path: '/',
      ),
    );
    final controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF1A120E))
      ..loadRequest(page);
    if (mounted) setState(() => _controller = controller);
  }

  @override
  Widget build(BuildContext context) {
    final controller = _controller;
    return Scaffold(
      backgroundColor: const Color(0xFF1A120E),
      appBar: AppBar(
        title: const Text('管理后台'),
        leading: IconButton(
          onPressed: () => context.canPop() ? context.pop() : context.go('/profile'),
          icon: const Icon(Icons.arrow_back),
        ),
      ),
      body: _error != null
          ? Center(child: Text(_error!))
          : controller == null
          ? const Center(child: CircularProgressIndicator())
          : WebViewWidget(controller: controller),
    );
  }
}
