// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'game_entry.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$GameEntry {

 String get id; String get title; String get titleZh; String get titleEn; GameOrigin get origin; String? get coverUrl; String? get coverAsset; String? get romAsset; String? get localPath; bool get ready;
/// Create a copy of GameEntry
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$GameEntryCopyWith<GameEntry> get copyWith => _$GameEntryCopyWithImpl<GameEntry>(this as GameEntry, _$identity);



@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is GameEntry&&(identical(other.id, id) || other.id == id)&&(identical(other.title, title) || other.title == title)&&(identical(other.titleZh, titleZh) || other.titleZh == titleZh)&&(identical(other.titleEn, titleEn) || other.titleEn == titleEn)&&(identical(other.origin, origin) || other.origin == origin)&&(identical(other.coverUrl, coverUrl) || other.coverUrl == coverUrl)&&(identical(other.coverAsset, coverAsset) || other.coverAsset == coverAsset)&&(identical(other.romAsset, romAsset) || other.romAsset == romAsset)&&(identical(other.localPath, localPath) || other.localPath == localPath)&&(identical(other.ready, ready) || other.ready == ready));
}


@override
int get hashCode => Object.hash(runtimeType,id,title,titleZh,titleEn,origin,coverUrl,coverAsset,romAsset,localPath,ready);

@override
String toString() {
  return 'GameEntry(id: $id, title: $title, titleZh: $titleZh, titleEn: $titleEn, origin: $origin, coverUrl: $coverUrl, coverAsset: $coverAsset, romAsset: $romAsset, localPath: $localPath, ready: $ready)';
}


}

/// @nodoc
abstract mixin class $GameEntryCopyWith<$Res>  {
  factory $GameEntryCopyWith(GameEntry value, $Res Function(GameEntry) _then) = _$GameEntryCopyWithImpl;
@useResult
$Res call({
 String id, String title, String titleZh, String titleEn, GameOrigin origin, String? coverUrl, String? coverAsset, String? romAsset, String? localPath, bool ready
});




}
/// @nodoc
class _$GameEntryCopyWithImpl<$Res>
    implements $GameEntryCopyWith<$Res> {
  _$GameEntryCopyWithImpl(this._self, this._then);

  final GameEntry _self;
  final $Res Function(GameEntry) _then;

/// Create a copy of GameEntry
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? title = null,Object? titleZh = null,Object? titleEn = null,Object? origin = null,Object? coverUrl = freezed,Object? coverAsset = freezed,Object? romAsset = freezed,Object? localPath = freezed,Object? ready = null,}) {
  return _then(_self.copyWith(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,title: null == title ? _self.title : title // ignore: cast_nullable_to_non_nullable
as String,titleZh: null == titleZh ? _self.titleZh : titleZh // ignore: cast_nullable_to_non_nullable
as String,titleEn: null == titleEn ? _self.titleEn : titleEn // ignore: cast_nullable_to_non_nullable
as String,origin: null == origin ? _self.origin : origin // ignore: cast_nullable_to_non_nullable
as GameOrigin,coverUrl: freezed == coverUrl ? _self.coverUrl : coverUrl // ignore: cast_nullable_to_non_nullable
as String?,coverAsset: freezed == coverAsset ? _self.coverAsset : coverAsset // ignore: cast_nullable_to_non_nullable
as String?,romAsset: freezed == romAsset ? _self.romAsset : romAsset // ignore: cast_nullable_to_non_nullable
as String?,localPath: freezed == localPath ? _self.localPath : localPath // ignore: cast_nullable_to_non_nullable
as String?,ready: null == ready ? _self.ready : ready // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [GameEntry].
extension GameEntryPatterns on GameEntry {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _GameEntry value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _GameEntry() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _GameEntry value)  $default,){
final _that = this;
switch (_that) {
case _GameEntry():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _GameEntry value)?  $default,){
final _that = this;
switch (_that) {
case _GameEntry() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String title,  String titleZh,  String titleEn,  GameOrigin origin,  String? coverUrl,  String? coverAsset,  String? romAsset,  String? localPath,  bool ready)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _GameEntry() when $default != null:
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.origin,_that.coverUrl,_that.coverAsset,_that.romAsset,_that.localPath,_that.ready);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String title,  String titleZh,  String titleEn,  GameOrigin origin,  String? coverUrl,  String? coverAsset,  String? romAsset,  String? localPath,  bool ready)  $default,) {final _that = this;
switch (_that) {
case _GameEntry():
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.origin,_that.coverUrl,_that.coverAsset,_that.romAsset,_that.localPath,_that.ready);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String title,  String titleZh,  String titleEn,  GameOrigin origin,  String? coverUrl,  String? coverAsset,  String? romAsset,  String? localPath,  bool ready)?  $default,) {final _that = this;
switch (_that) {
case _GameEntry() when $default != null:
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.origin,_that.coverUrl,_that.coverAsset,_that.romAsset,_that.localPath,_that.ready);case _:
  return null;

}
}

}

/// @nodoc


class _GameEntry implements GameEntry {
  const _GameEntry({required this.id, required this.title, this.titleZh = '', this.titleEn = '', required this.origin, this.coverUrl, this.coverAsset, this.romAsset, this.localPath, this.ready = false});
  

@override final  String id;
@override final  String title;
@override@JsonKey() final  String titleZh;
@override@JsonKey() final  String titleEn;
@override final  GameOrigin origin;
@override final  String? coverUrl;
@override final  String? coverAsset;
@override final  String? romAsset;
@override final  String? localPath;
@override@JsonKey() final  bool ready;

/// Create a copy of GameEntry
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$GameEntryCopyWith<_GameEntry> get copyWith => __$GameEntryCopyWithImpl<_GameEntry>(this, _$identity);



@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is _GameEntry&&(identical(other.id, id) || other.id == id)&&(identical(other.title, title) || other.title == title)&&(identical(other.titleZh, titleZh) || other.titleZh == titleZh)&&(identical(other.titleEn, titleEn) || other.titleEn == titleEn)&&(identical(other.origin, origin) || other.origin == origin)&&(identical(other.coverUrl, coverUrl) || other.coverUrl == coverUrl)&&(identical(other.coverAsset, coverAsset) || other.coverAsset == coverAsset)&&(identical(other.romAsset, romAsset) || other.romAsset == romAsset)&&(identical(other.localPath, localPath) || other.localPath == localPath)&&(identical(other.ready, ready) || other.ready == ready));
}


@override
int get hashCode => Object.hash(runtimeType,id,title,titleZh,titleEn,origin,coverUrl,coverAsset,romAsset,localPath,ready);

@override
String toString() {
  return 'GameEntry(id: $id, title: $title, titleZh: $titleZh, titleEn: $titleEn, origin: $origin, coverUrl: $coverUrl, coverAsset: $coverAsset, romAsset: $romAsset, localPath: $localPath, ready: $ready)';
}


}

/// @nodoc
abstract mixin class _$GameEntryCopyWith<$Res> implements $GameEntryCopyWith<$Res> {
  factory _$GameEntryCopyWith(_GameEntry value, $Res Function(_GameEntry) _then) = __$GameEntryCopyWithImpl;
@override @useResult
$Res call({
 String id, String title, String titleZh, String titleEn, GameOrigin origin, String? coverUrl, String? coverAsset, String? romAsset, String? localPath, bool ready
});




}
/// @nodoc
class __$GameEntryCopyWithImpl<$Res>
    implements _$GameEntryCopyWith<$Res> {
  __$GameEntryCopyWithImpl(this._self, this._then);

  final _GameEntry _self;
  final $Res Function(_GameEntry) _then;

/// Create a copy of GameEntry
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? title = null,Object? titleZh = null,Object? titleEn = null,Object? origin = null,Object? coverUrl = freezed,Object? coverAsset = freezed,Object? romAsset = freezed,Object? localPath = freezed,Object? ready = null,}) {
  return _then(_GameEntry(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,title: null == title ? _self.title : title // ignore: cast_nullable_to_non_nullable
as String,titleZh: null == titleZh ? _self.titleZh : titleZh // ignore: cast_nullable_to_non_nullable
as String,titleEn: null == titleEn ? _self.titleEn : titleEn // ignore: cast_nullable_to_non_nullable
as String,origin: null == origin ? _self.origin : origin // ignore: cast_nullable_to_non_nullable
as GameOrigin,coverUrl: freezed == coverUrl ? _self.coverUrl : coverUrl // ignore: cast_nullable_to_non_nullable
as String?,coverAsset: freezed == coverAsset ? _self.coverAsset : coverAsset // ignore: cast_nullable_to_non_nullable
as String?,romAsset: freezed == romAsset ? _self.romAsset : romAsset // ignore: cast_nullable_to_non_nullable
as String?,localPath: freezed == localPath ? _self.localPath : localPath // ignore: cast_nullable_to_non_nullable
as String?,ready: null == ready ? _self.ready : ready // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
