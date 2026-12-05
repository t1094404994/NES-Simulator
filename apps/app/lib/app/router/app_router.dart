import 'package:flutter/foundation.dart';
import 'package:go_router/go_router.dart';
import 'package:riverpod_annotation/riverpod_annotation.dart';

import '../../features/admin/presentation/admin_page.dart';
import '../../features/admin/presentation/forbidden_page.dart';
import '../../features/auth/domain/auth_session.dart';
import '../../features/auth/presentation/auth_controller.dart';
import '../../features/auth/presentation/login_page.dart';
import '../../features/auth/presentation/profile_page.dart';
import '../../features/library/presentation/library_page.dart';
import '../../features/play/presentation/play_page.dart';
import '../../shared/widgets/app_shell.dart';
import 'auth_redirect.dart';

part 'app_router.g.dart';

@Riverpod(keepAlive: true)
GoRouter appRouter(Ref ref) {
  final refresh = ValueNotifier<int>(0);
  ref.onDispose(refresh.dispose);
  ref.listen(authControllerProvider, (_, _) => refresh.value++);
  return GoRouter(
    initialLocation: '/',
    refreshListenable: refresh,
    redirect: (context, state) {
      final auth = ref.read(authControllerProvider);
      final session = auth.asData?.value;
      return redirectForAuth(
        loading: auth.isLoading && session == null,
        guest: session is! AuthenticatedSession,
        role: session is AuthenticatedSession ? session.role : null,
        path: state.uri.path,
      );
    },
    routes: [
      ShellRoute(
        builder: (context, state, child) => AppShell(location: state.uri.path, child: child),
        routes: [
          GoRoute(path: '/', builder: (context, state) => const LibraryPage()),
          GoRoute(path: '/profile', builder: (context, state) => const ProfilePage()),
        ],
      ),
      GoRoute(path: '/login', builder: (context, state) => const LoginPage()),
      GoRoute(path: '/forbidden', builder: (context, state) => const ForbiddenPage()),
      GoRoute(path: '/admin', builder: (context, state) => const AdminPage()),
      GoRoute(
        path: '/play/:origin/:id',
        builder: (context, state) =>
            PlayPage(origin: state.pathParameters['origin']!, id: state.pathParameters['id']!),
      ),
    ],
  );
}
