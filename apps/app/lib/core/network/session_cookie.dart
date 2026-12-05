import 'package:riverpod_annotation/riverpod_annotation.dart';

part 'session_cookie.g.dart';

@Riverpod(keepAlive: true)
class SessionCookie extends _$SessionCookie {
  @override
  String? build() => null;

  void set(String? value) => state = value;
}
