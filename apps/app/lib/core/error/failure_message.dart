import 'app_failure.dart';

AppFailure? failureFromStatus(int? status, String message) {
  if (status == null || status < 400) return null;
  final text = message.isEmpty ? '请求失败' : message;
  if (status == 401) return const AppFailure.unauthorized();
  if (status == 403) return AppFailure.forbidden(text);
  return AppFailure.business(code: '$status', message: text);
}

String failureMessage(AppFailure failure) => switch (failure) {
  NetworkFailure(:final message) => '网络异常：$message',
  UnauthorizedFailure() => '邮箱或密码不正确',
  ForbiddenFailure(:final message) => message.isEmpty ? '只有管理员可以登录' : message,
  BusinessFailure(:final message) => message,
};
