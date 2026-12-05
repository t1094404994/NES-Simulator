// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'builtin_record.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_BuiltinRecord _$BuiltinRecordFromJson(Map<String, dynamic> json) =>
    _BuiltinRecord(
      id: json['id'] as String,
      title: json['title'] as String,
      titleZh: json['titleZh'] as String? ?? '',
      titleEn: json['titleEn'] as String? ?? '',
      romAsset: json['romAsset'] as String,
      coverAsset: json['coverAsset'] as String?,
    );

Map<String, dynamic> _$BuiltinRecordToJson(_BuiltinRecord instance) =>
    <String, dynamic>{
      'id': instance.id,
      'title': instance.title,
      'titleZh': instance.titleZh,
      'titleEn': instance.titleEn,
      'romAsset': instance.romAsset,
      'coverAsset': instance.coverAsset,
    };
