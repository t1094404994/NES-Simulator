import 'package:freezed_annotation/freezed_annotation.dart';

part 'app_failure.freezed.dart';

@freezed
sealed class AppFailure with _$AppFailure implements Exception {
  const factory AppFailure.network(String message) = NetworkFailure;
  const factory AppFailure.unauthorized() = UnauthorizedFailure;
  const factory AppFailure.forbidden(String message) = ForbiddenFailure;
  const factory AppFailure.business({required String code, required String message}) =
      BusinessFailure;
}
