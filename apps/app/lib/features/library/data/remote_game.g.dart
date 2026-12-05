// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'remote_game.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RemoteGame _$RemoteGameFromJson(Map<String, dynamic> json) => _RemoteGame(
  id: json['id'] as String,
  title: json['title'] as String,
  titleZh: json['titleZh'] as String? ?? '',
  titleEn: json['titleEn'] as String? ?? '',
  slug: json['slug'] as String?,
  coverUrl: json['coverUrl'] as String? ?? '',
  createdAt: (json['createdAt'] as num?)?.toInt() ?? 0,
  updatedAt: (json['updatedAt'] as num?)?.toInt() ?? 0,
);

Map<String, dynamic> _$RemoteGameToJson(_RemoteGame instance) =>
    <String, dynamic>{
      'id': instance.id,
      'title': instance.title,
      'titleZh': instance.titleZh,
      'titleEn': instance.titleEn,
      'slug': instance.slug,
      'coverUrl': instance.coverUrl,
      'createdAt': instance.createdAt,
      'updatedAt': instance.updatedAt,
    };
