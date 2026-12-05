import 'package:freezed_annotation/freezed_annotation.dart';

part 'builtin_record.freezed.dart';
part 'builtin_record.g.dart';

@freezed
abstract class BuiltinRecord with _$BuiltinRecord {
  const factory BuiltinRecord({
    required String id,
    required String title,
    @Default('') String titleZh,
    @Default('') String titleEn,
    required String romAsset,
    String? coverAsset,
  }) = _BuiltinRecord;

  factory BuiltinRecord.fromJson(Map<String, dynamic> json) => _$BuiltinRecordFromJson(json);
}
