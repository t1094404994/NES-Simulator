import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:liquid_glass_widgets/liquid_glass_widgets.dart';

import '../../../core/error/app_failure.dart';
import '../../../core/error/failure_message.dart';
import 'auth_controller.dart';
import '../domain/auth_session.dart';

class LoginPage extends ConsumerStatefulWidget {
  const LoginPage({super.key});

  @override
  ConsumerState<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends ConsumerState<LoginPage> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _error;
  bool _submitting = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _submitting = true;
      _error = null;
    });
    await ref.read(authControllerProvider.notifier).login(_email.text, _password.text);
    if (!mounted) return;
    final auth = ref.read(authControllerProvider);
    setState(() => _submitting = false);
    if (auth.hasError) {
      final error = auth.error;
      setState(() => _error = error is AppFailure ? failureMessage(error) : '登录失败');
      return;
    }
    final session = auth.asData?.value;
    final from = GoRouterState.of(context).uri.queryParameters['from'];
    if (session != null && session.isAdmin && from == '/admin') {
      context.go('/admin');
      return;
    }
    context.go('/profile');
  }

  @override
  Widget build(BuildContext context) {
    return GlassScaffold(
      extendBody: false,
      backgroundColor: const Color(0xFF1A120E),
      appBar: GlassAppBar(
        title: const Text('登录'),
        leading: GlassButton(
          icon: const Icon(Icons.arrow_back),
          onTap: () => context.canPop() ? context.pop() : context.go('/'),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
        children: [
          const Text('使用管理员账号登录。游客不登录也可以玩游戏。'),
          const SizedBox(height: 20),
          GlassTextField(
            controller: _email,
            placeholder: '邮箱',
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.next,
            autofillHints: const [AutofillHints.email],
          ),
          const SizedBox(height: 12),
          GlassTextField(
            controller: _password,
            placeholder: '密码',
            obscureText: true,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) {
              if (!_submitting) _submit();
            },
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: Color(0xFFFFB4A8))),
          ],
          const SizedBox(height: 20),
          Center(
            child: GlassButton.custom(
              width: 180,
              height: 48,
              shape: const LiquidRoundedRectangle(borderRadius: 24),
              onTap: _submitting ? () {} : _submit,
              child: Text(_submitting ? '登录中' : '登录'),
            ),
          ),
        ],
      ),
    );
  }
}
