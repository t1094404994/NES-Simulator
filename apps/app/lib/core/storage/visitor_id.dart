import 'dart:math';

import 'package:riverpod_annotation/riverpod_annotation.dart';
import 'package:shared_preferences/shared_preferences.dart';

part 'visitor_id.g.dart';

@Riverpod(keepAlive: true)
SharedPreferences sharedPreferences(Ref ref) {
  throw StateError('sharedPreferencesProvider must be overridden');
}

@Riverpod(keepAlive: true)
class VisitorId extends _$VisitorId {
  @override
  String build() {
    final prefs = ref.watch(sharedPreferencesProvider);
    final existing = prefs.getString('visitor_id');
    if (existing != null && existing.isNotEmpty) return existing;
    final id = _randomId();
    prefs.setString('visitor_id', id);
    return id;
  }

  Future<void> adopt(String id) async {
    if (id.isEmpty || id == state) return;
    await ref.read(sharedPreferencesProvider).setString('visitor_id', id);
    state = id;
  }
}

String _randomId() {
  final random = Random.secure();
  final bytes = List<int>.generate(16, (_) => random.nextInt(256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  String hex(int value) => value.toRadixString(16).padLeft(2, '0');
  final text = bytes.map(hex).join();
  return '${text.substring(0, 8)}-${text.substring(8, 12)}-${text.substring(12, 16)}-${text.substring(16, 20)}-${text.substring(20)}';
}
