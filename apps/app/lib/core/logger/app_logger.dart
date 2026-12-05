import 'package:flutter/foundation.dart';

class AppLogger {
  void info(String message) => debugPrint('[nes] $message');

  void error(String message, {Object? error}) {
    debugPrint('[nes] $message${error == null ? '' : ' $error'}');
  }
}
