import 'package:dio/dio.dart';
import 'package:riverpod_annotation/riverpod_annotation.dart';

import '../../features/library/data/remote_game.dart';
import '../error/app_failure.dart';
import '../logger/app_logger.dart';
import 'cookie.dart';
import 'dio_client.dart';

part 'nes_api.g.dart';

class Account {
  const Account({required this.email, required this.role});

  final String email;
  final String role;
}

class NesApi {
  NesApi(this._dio, this._logger);

  final Dio _dio;
  final AppLogger _logger;

  Future<String> login(String email, String password) {
    return guardDio(() async {
      final response = await _dio.post<dynamic>(
        '/api/admin/login',
        data: {'email': email, 'password': password},
      );
      final cookie = readSessionCookie(response.headers.map['set-cookie']);
      if (cookie == null) {
        throw const AppFailure.business(code: 'cookie', message: '登录响应没有会话');
      }
      return cookie;
    });
  }

  Future<Account> me() {
    return guardDio(() async {
      final response = await _dio.get<dynamic>('/api/admin/me');
      final data = jsonBody(response.data);
      if (data is! Map) {
        throw const AppFailure.business(code: 'me', message: '账号信息无效');
      }
      final email = data['email'];
      final role = data['role'];
      if (email is! String || role is! String) {
        throw const AppFailure.business(code: 'me', message: '账号信息无效');
      }
      return Account(email: email, role: role);
    });
  }

  Future<void> logout() {
    return guardDio(() async {
      await _dio.post<dynamic>('/api/admin/logout');
    });
  }

  Future<List<RemoteGame>> games() {
    return guardDio(() async {
      final response = await _dio.get<dynamic>('/api/games');
      final data = jsonBody(response.data);
      if (data is! List) return const [];
      return [
        for (final item in data)
          if (item is Map) RemoteGame.fromJson(Map<String, dynamic>.from(item)),
      ];
    });
  }

  Future<void> downloadRom(String id, String path) {
    return guardDio(() => _dio.download('/roms/$id.nes', path));
  }

  Future<String?> trackVisit() {
    return guardDio(() async {
      final response = await _dio.post<dynamic>('/api/track/visit');
      return _visitor(response.data);
    });
  }

  Future<String?> trackPlay(String gameId) {
    return guardDio(() async {
      final response = await _dio.post<dynamic>('/api/track/play', data: {'gameId': gameId});
      return _visitor(response.data);
    });
  }

  String? _visitor(Object? body) {
    final data = jsonBody(body);
    if (data is Map && data['visitorId'] is String) {
      return data['visitorId'] as String;
    }
    _logger.info('track response had no visitor');
    return null;
  }
}

@Riverpod(keepAlive: true)
NesApi nesApi(Ref ref) {
  return NesApi(ref.watch(dioProvider), ref.watch(appLoggerProvider));
}
