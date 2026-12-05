import 'package:dio/dio.dart';

import '../error/app_failure.dart';
import '../error/failure_message.dart';

AppFailure mapDioException(DioException error) {
  final response = error.response;
  if (response != null) {
    final mapped = failureFromStatus(response.statusCode, messageFromBody(response.data));
    if (mapped != null) return mapped;
  }
  return AppFailure.network(error.message ?? '网络不可用');
}

String messageFromBody(Object? data) {
  if (data is Map && data['error'] is String) return data['error'] as String;
  if (data is String && data.isNotEmpty) return data;
  return '';
}
