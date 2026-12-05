// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'remote_game.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RemoteGame {

 String get id; String get title; String get titleZh; String get titleEn; String? get slug; String get coverUrl; int get createdAt; int get updatedAt;
/// Create a copy of RemoteGame
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RemoteGameCopyWith<RemoteGame> get copyWith => _$RemoteGameCopyWithImpl<RemoteGame>(this as RemoteGame, _$identity);

  /// Serializes this RemoteGame to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RemoteGame&&(identical(other.id, id) || other.id == id)&&(identical(other.title, title) || other.title == title)&&(identical(other.titleZh, titleZh) || other.titleZh == titleZh)&&(identical(other.titleEn, titleEn) || other.titleEn == titleEn)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.coverUrl, coverUrl) || other.coverUrl == coverUrl)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.updatedAt, updatedAt) || other.updatedAt == updatedAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode => Object.hash(runtimeType,id,title,titleZh,titleEn,slug,coverUrl,createdAt,updatedAt);

@override
String toString() {
  return 'RemoteGame(id: $id, title: $title, titleZh: $titleZh, titleEn: $titleEn, slug: $slug, coverUrl: $coverUrl, createdAt: $createdAt, updatedAt: $updatedAt)';
}


}

/// @nodoc
abstract mixin class $RemoteGameCopyWith<$Res>  {
  factory $RemoteGameCopyWith(RemoteGame value, $Res Function(RemoteGame) _then) = _$RemoteGameCopyWithImpl;
@useResult
$Res call({
 String id, String title, String titleZh, String titleEn, String? slug, String coverUrl, int createdAt, int updatedAt
});




}
/// @nodoc
class _$RemoteGameCopyWithImpl<$Res>
    implements $RemoteGameCopyWith<$Res> {
  _$RemoteGameCopyWithImpl(this._self, this._then);

  final RemoteGame _self;
  final $Res Function(RemoteGame) _then;

/// Create a copy of RemoteGame
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? title = null,Object? titleZh = null,Object? titleEn = null,Object? slug = freezed,Object? coverUrl = null,Object? createdAt = null,Object? updatedAt = null,}) {
  return _then(_self.copyWith(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,title: null == title ? _self.title : title // ignore: cast_nullable_to_non_nullable
as String,titleZh: null == titleZh ? _self.titleZh : titleZh // ignore: cast_nullable_to_non_nullable
as String,titleEn: null == titleEn ? _self.titleEn : titleEn // ignore: cast_nullable_to_non_nullable
as String,slug: freezed == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String?,coverUrl: null == coverUrl ? _self.coverUrl : coverUrl // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as int,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [RemoteGame].
extension RemoteGamePatterns on RemoteGame {
/// A variant of `map` that fallback to returning `orElse`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RemoteGame value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RemoteGame() when $default != null:
return $default(_that);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// Callbacks receives the raw object, upcasted.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case final Subclass2 value:
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RemoteGame value)  $default,){
final _that = this;
switch (_that) {
case _RemoteGame():
return $default(_that);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `map` that fallback to returning `null`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RemoteGame value)?  $default,){
final _that = this;
switch (_that) {
case _RemoteGame() when $default != null:
return $default(_that);case _:
  return null;

}
}
/// A variant of `when` that fallback to an `orElse` callback.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String title,  String titleZh,  String titleEn,  String? slug,  String coverUrl,  int createdAt,  int updatedAt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RemoteGame() when $default != null:
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.slug,_that.coverUrl,_that.createdAt,_that.updatedAt);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// As opposed to `map`, this offers destructuring.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case Subclass2(:final field2):
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String title,  String titleZh,  String titleEn,  String? slug,  String coverUrl,  int createdAt,  int updatedAt)  $default,) {final _that = this;
switch (_that) {
case _RemoteGame():
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.slug,_that.coverUrl,_that.createdAt,_that.updatedAt);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `when` that fallback to returning `null`
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String title,  String titleZh,  String titleEn,  String? slug,  String coverUrl,  int createdAt,  int updatedAt)?  $default,) {final _that = this;
switch (_that) {
case _RemoteGame() when $default != null:
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.slug,_that.coverUrl,_that.createdAt,_that.updatedAt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RemoteGame implements RemoteGame {
  const _RemoteGame({required this.id, required this.title, this.titleZh = '', this.titleEn = '', this.slug, this.coverUrl = '', this.createdAt = 0, this.updatedAt = 0});
  factory _RemoteGame.fromJson(Map<String, dynamic> json) => _$RemoteGameFromJson(json);

@override final  String id;
@override final  String title;
@override@JsonKey() final  String titleZh;
@override@JsonKey() final  String titleEn;
@override final  String? slug;
@override@JsonKey() final  String coverUrl;
@override@JsonKey() final  int createdAt;
@override@JsonKey() final  int updatedAt;

/// Create a copy of RemoteGame
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RemoteGameCopyWith<_RemoteGame> get copyWith => __$RemoteGameCopyWithImpl<_RemoteGame>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RemoteGameToJson(this, );
}

@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is _RemoteGame&&(identical(other.id, id) || other.id == id)&&(identical(other.title, title) || other.title == title)&&(identical(other.titleZh, titleZh) || other.titleZh == titleZh)&&(identical(other.titleEn, titleEn) || other.titleEn == titleEn)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.coverUrl, coverUrl) || other.coverUrl == coverUrl)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.updatedAt, updatedAt) || other.updatedAt == updatedAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode => Object.hash(runtimeType,id,title,titleZh,titleEn,slug,coverUrl,createdAt,updatedAt);

@override
String toString() {
  return 'RemoteGame(id: $id, title: $title, titleZh: $titleZh, titleEn: $titleEn, slug: $slug, coverUrl: $coverUrl, createdAt: $createdAt, updatedAt: $updatedAt)';
}


}

/// @nodoc
abstract mixin class _$RemoteGameCopyWith<$Res> implements $RemoteGameCopyWith<$Res> {
  factory _$RemoteGameCopyWith(_RemoteGame value, $Res Function(_RemoteGame) _then) = __$RemoteGameCopyWithImpl;
@override @useResult
$Res call({
 String id, String title, String titleZh, String titleEn, String? slug, String coverUrl, int createdAt, int updatedAt
});




}
/// @nodoc
class __$RemoteGameCopyWithImpl<$Res>
    implements _$RemoteGameCopyWith<$Res> {
  __$RemoteGameCopyWithImpl(this._self, this._then);

  final _RemoteGame _self;
  final $Res Function(_RemoteGame) _then;

/// Create a copy of RemoteGame
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? title = null,Object? titleZh = null,Object? titleEn = null,Object? slug = freezed,Object? coverUrl = null,Object? createdAt = null,Object? updatedAt = null,}) {
  return _then(_RemoteGame(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,title: null == title ? _self.title : title // ignore: cast_nullable_to_non_nullable
as String,titleZh: null == titleZh ? _self.titleZh : titleZh // ignore: cast_nullable_to_non_nullable
as String,titleEn: null == titleEn ? _self.titleEn : titleEn // ignore: cast_nullable_to_non_nullable
as String,slug: freezed == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String?,coverUrl: null == coverUrl ? _self.coverUrl : coverUrl // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as int,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
