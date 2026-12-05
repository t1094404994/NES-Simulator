import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:riverpod_annotation/riverpod_annotation.dart';

import '../../app/config/app_config.dart';
import '../error/map_failure.dart';
import '../logger/app_logger.dart';
import '../storage/visitor_id.dart';
import 'cookie.dart';
import 'session_cookie.dart';

part 'dio_client.g.dart';

@Riverpod(keepAlive: true)
AppLogger appLogger(Ref ref) => AppLogger();

@Riverpod(keepAlive: true)
class ApiBase extends _$ApiBase {
  @override
  String build() {
    final saved = ref.watch(sharedPreferencesProvider).getString('api_base');
    if (saved == null || saved.isEmpty) return AppConfig.defaultApiBase;
    return normalizeApiBase(saved, fallback: AppConfig.defaultApiBase);
  }

  Future<void> update(String raw) async {
    final next = raw.trim().isEmpty
        ? AppConfig.defaultApiBase
        : normalizeApiBase(raw, fallback: '');
    if (next.isEmpty) {
      throw StateError('invalid api base');
    }
    await ref.read(sharedPreferencesProvider).setString('api_base', next);
    state = next;
  }
}

@Riverpod(keepAlive: true)
Dio dio(Ref ref) {
  final base = ref.watch(apiBaseProvider);
  final client = Dio(
    BaseOptions(
      baseUrl: base,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 30),
      headers: const {'Accept': 'application/json'},
    ),
  );
  client.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) {
        final cookie = ref.read(sessionCookieProvider);
        if (cookie != null && cookie.isNotEmpty) {
          options.headers['Cookie'] = '${AppConfig.sessionCookieName}=$cookie';
        }
        final visitor = ref.read(visitorIdProvider);
        if (visitor.isNotEmpty) {
          options.headers['X-Nes-Visitor'] = visitor;
        }
        handler.next(options);
      },
    ),
  );
  ref.onDispose(client.close);
  return client;
}

Future<T> guardDio<T>(Future<T> Function() run) async {
  try {
    return await run();
  } on DioException catch (error) {
    throw mapDioException(error);
  }
}

String? setCookieValue(Response<dynamic> response) {
  return readSessionCookie(response.headers.map['set-cookie']);
}

dynamic jsonBody(Object? data) {
  if (data is String && data.isNotEmpty) return jsonDecode(data);
  return data;
}
