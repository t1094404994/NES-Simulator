import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:riverpod_annotation/riverpod_annotation.dart';

import '../../../core/logger/app_logger.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/nes_api.dart';
import '../../../core/network/session_cookie.dart';
import '../domain/auth_session.dart';

part 'auth_repository.g.dart';

class SessionStore {
  SessionStore(this._storage);

  final FlutterSecureStorage _storage;
  static const _key = 'nes_admin_cookie';

  Future<String?> read() => _storage.read(key: _key);
  Future<void> write(String value) => _storage.write(key: _key, value: value);
  Future<void> delete() => _storage.delete(key: _key);
}

class AuthRepository {
  AuthRepository({
    required this.api,
    required this.store,
    required this.setCookie,
    required this.logger,
  });

  final NesApi api;
  final SessionStore store;
  final void Function(String? cookie) setCookie;
  final AppLogger logger;

  Future<AuthSession> restore() async {
    final cookie = await store.read();
    if (cookie == null || cookie.isEmpty) {
      setCookie(null);
      return const AuthSession.guest();
    }
    setCookie(cookie);
    try {
      final account = await api.me();
      return AuthSession.authenticated(email: account.email, role: account.role, cookie: cookie);
    } catch (error) {
      logger.error('session restore failed', error: error);
      await store.delete();
      setCookie(null);
      return const AuthSession.guest();
    }
  }

  Future<AuthSession> login(String email, String password) async {
    final cookie = await api.login(email.trim(), password);
    setCookie(cookie);
    await store.write(cookie);
    try {
      final account = await api.me();
      return AuthSession.authenticated(email: account.email, role: account.role, cookie: cookie);
    } catch (error) {
      await store.delete();
      setCookie(null);
      rethrow;
    }
  }

  Future<void> logout() async {
    try {
      await api.logout();
    } catch (error) {
      logger.error('logout request failed', error: error);
    }
    await store.delete();
    setCookie(null);
  }
}

@Riverpod(keepAlive: true)
SessionStore sessionStore(Ref ref) => SessionStore(const FlutterSecureStorage());

@Riverpod(keepAlive: true)
AuthRepository authRepository(Ref ref) {
  return AuthRepository(
    api: ref.watch(nesApiProvider),
    store: ref.watch(sessionStoreProvider),
    setCookie: ref.read(sessionCookieProvider.notifier).set,
    logger: ref.watch(appLoggerProvider),
  );
}
