// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'builtin_record.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$BuiltinRecord {

 String get id; String get title; String get titleZh; String get titleEn; String get romAsset; String? get coverAsset;
/// Create a copy of BuiltinRecord
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$BuiltinRecordCopyWith<BuiltinRecord> get copyWith => _$BuiltinRecordCopyWithImpl<BuiltinRecord>(this as BuiltinRecord, _$identity);

  /// Serializes this BuiltinRecord to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is BuiltinRecord&&(identical(other.id, id) || other.id == id)&&(identical(other.title, title) || other.title == title)&&(identical(other.titleZh, titleZh) || other.titleZh == titleZh)&&(identical(other.titleEn, titleEn) || other.titleEn == titleEn)&&(identical(other.romAsset, romAsset) || other.romAsset == romAsset)&&(identical(other.coverAsset, coverAsset) || other.coverAsset == coverAsset));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode => Object.hash(runtimeType,id,title,titleZh,titleEn,romAsset,coverAsset);

@override
String toString() {
  return 'BuiltinRecord(id: $id, title: $title, titleZh: $titleZh, titleEn: $titleEn, romAsset: $romAsset, coverAsset: $coverAsset)';
}


}

/// @nodoc
abstract mixin class $BuiltinRecordCopyWith<$Res>  {
  factory $BuiltinRecordCopyWith(BuiltinRecord value, $Res Function(BuiltinRecord) _then) = _$BuiltinRecordCopyWithImpl;
@useResult
$Res call({
 String id, String title, String titleZh, String titleEn, String romAsset, String? coverAsset
});




}
/// @nodoc
class _$BuiltinRecordCopyWithImpl<$Res>
    implements $BuiltinRecordCopyWith<$Res> {
  _$BuiltinRecordCopyWithImpl(this._self, this._then);

  final BuiltinRecord _self;
  final $Res Function(BuiltinRecord) _then;

/// Create a copy of BuiltinRecord
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? title = null,Object? titleZh = null,Object? titleEn = null,Object? romAsset = null,Object? coverAsset = freezed,}) {
  return _then(_self.copyWith(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,title: null == title ? _self.title : title // ignore: cast_nullable_to_non_nullable
as String,titleZh: null == titleZh ? _self.titleZh : titleZh // ignore: cast_nullable_to_non_nullable
as String,titleEn: null == titleEn ? _self.titleEn : titleEn // ignore: cast_nullable_to_non_nullable
as String,romAsset: null == romAsset ? _self.romAsset : romAsset // ignore: cast_nullable_to_non_nullable
as String,coverAsset: freezed == coverAsset ? _self.coverAsset : coverAsset // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [BuiltinRecord].
extension BuiltinRecordPatterns on BuiltinRecord {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _BuiltinRecord value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _BuiltinRecord() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _BuiltinRecord value)  $default,){
final _that = this;
switch (_that) {
case _BuiltinRecord():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _BuiltinRecord value)?  $default,){
final _that = this;
switch (_that) {
case _BuiltinRecord() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String title,  String titleZh,  String titleEn,  String romAsset,  String? coverAsset)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _BuiltinRecord() when $default != null:
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.romAsset,_that.coverAsset);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String title,  String titleZh,  String titleEn,  String romAsset,  String? coverAsset)  $default,) {final _that = this;
switch (_that) {
case _BuiltinRecord():
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.romAsset,_that.coverAsset);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String title,  String titleZh,  String titleEn,  String romAsset,  String? coverAsset)?  $default,) {final _that = this;
switch (_that) {
case _BuiltinRecord() when $default != null:
return $default(_that.id,_that.title,_that.titleZh,_that.titleEn,_that.romAsset,_that.coverAsset);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _BuiltinRecord implements BuiltinRecord {
  const _BuiltinRecord({required this.id, required this.title, this.titleZh = '', this.titleEn = '', required this.romAsset, this.coverAsset});
  factory _BuiltinRecord.fromJson(Map<String, dynamic> json) => _$BuiltinRecordFromJson(json);

@override final  String id;
@override final  String title;
@override@JsonKey() final  String titleZh;
@override@JsonKey() final  String titleEn;
@override final  String romAsset;
@override final  String? coverAsset;

/// Create a copy of BuiltinRecord
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$BuiltinRecordCopyWith<_BuiltinRecord> get copyWith => __$BuiltinRecordCopyWithImpl<_BuiltinRecord>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$BuiltinRecordToJson(this, );
}

@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is _BuiltinRecord&&(identical(other.id, id) || other.id == id)&&(identical(other.title, title) || other.title == title)&&(identical(other.titleZh, titleZh) || other.titleZh == titleZh)&&(identical(other.titleEn, titleEn) || other.titleEn == titleEn)&&(identical(other.romAsset, romAsset) || other.romAsset == romAsset)&&(identical(other.coverAsset, coverAsset) || other.coverAsset == coverAsset));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode => Object.hash(runtimeType,id,title,titleZh,titleEn,romAsset,coverAsset);

@override
String toString() {
  return 'BuiltinRecord(id: $id, title: $title, titleZh: $titleZh, titleEn: $titleEn, romAsset: $romAsset, coverAsset: $coverAsset)';
}


}

/// @nodoc
abstract mixin class _$BuiltinRecordCopyWith<$Res> implements $BuiltinRecordCopyWith<$Res> {
  factory _$BuiltinRecordCopyWith(_BuiltinRecord value, $Res Function(_BuiltinRecord) _then) = __$BuiltinRecordCopyWithImpl;
@override @useResult
$Res call({
 String id, String title, String titleZh, String titleEn, String romAsset, String? coverAsset
});




}
/// @nodoc
class __$BuiltinRecordCopyWithImpl<$Res>
    implements _$BuiltinRecordCopyWith<$Res> {
  __$BuiltinRecordCopyWithImpl(this._self, this._then);

  final _BuiltinRecord _self;
  final $Res Function(_BuiltinRecord) _then;

/// Create a copy of BuiltinRecord
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? title = null,Object? titleZh = null,Object? titleEn = null,Object? romAsset = null,Object? coverAsset = freezed,}) {
  return _then(_BuiltinRecord(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,title: null == title ? _self.title : title // ignore: cast_nullable_to_non_nullable
as String,titleZh: null == titleZh ? _self.titleZh : titleZh // ignore: cast_nullable_to_non_nullable
as String,titleEn: null == titleEn ? _self.titleEn : titleEn // ignore: cast_nullable_to_non_nullable
as String,romAsset: null == romAsset ? _self.romAsset : romAsset // ignore: cast_nullable_to_non_nullable
as String,coverAsset: freezed == coverAsset ? _self.coverAsset : coverAsset // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
