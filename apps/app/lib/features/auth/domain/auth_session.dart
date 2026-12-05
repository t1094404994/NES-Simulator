import 'package:freezed_annotation/freezed_annotation.dart';

part 'auth_session.freezed.dart';

@freezed
sealed class AuthSession with _$AuthSession {
  const factory AuthSession.guest() = GuestSession;
  const factory AuthSession.authenticated({
    required String email,
    required String role,
    required String cookie,
  }) = AuthenticatedSession;
}

extension AuthSessionRole on AuthSession {
  bool get isAdmin => switch (this) {
    GuestSession() => false,
    AuthenticatedSession(:final role) => role == 'admin',
  };

  String? get emailOrNull => switch (this) {
    GuestSession() => null,
    AuthenticatedSession(:final email) => email,
  };
}
