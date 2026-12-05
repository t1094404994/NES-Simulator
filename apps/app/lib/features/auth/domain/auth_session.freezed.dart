// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'auth_session.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$AuthSession {





@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AuthSession);
}


@override
int get hashCode => runtimeType.hashCode;

@override
String toString() {
  return 'AuthSession()';
}


}

/// @nodoc
class $AuthSessionCopyWith<$Res>  {
$AuthSessionCopyWith(AuthSession _, $Res Function(AuthSession) __);
}


/// Adds pattern-matching-related methods to [AuthSession].
extension AuthSessionPatterns on AuthSession {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>({TResult Function( GuestSession value)?  guest,TResult Function( AuthenticatedSession value)?  authenticated,required TResult orElse(),}){
final _that = this;
switch (_that) {
case GuestSession() when guest != null:
return guest(_that);case AuthenticatedSession() when authenticated != null:
return authenticated(_that);case _:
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

@optionalTypeArgs TResult map<TResult extends Object?>({required TResult Function( GuestSession value)  guest,required TResult Function( AuthenticatedSession value)  authenticated,}){
final _that = this;
switch (_that) {
case GuestSession():
return guest(_that);case AuthenticatedSession():
return authenticated(_that);}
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>({TResult? Function( GuestSession value)?  guest,TResult? Function( AuthenticatedSession value)?  authenticated,}){
final _that = this;
switch (_that) {
case GuestSession() when guest != null:
return guest(_that);case AuthenticatedSession() when authenticated != null:
return authenticated(_that);case _:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>({TResult Function()?  guest,TResult Function( String email,  String role,  String cookie)?  authenticated,required TResult orElse(),}) {final _that = this;
switch (_that) {
case GuestSession() when guest != null:
return guest();case AuthenticatedSession() when authenticated != null:
return authenticated(_that.email,_that.role,_that.cookie);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>({required TResult Function()  guest,required TResult Function( String email,  String role,  String cookie)  authenticated,}) {final _that = this;
switch (_that) {
case GuestSession():
return guest();case AuthenticatedSession():
return authenticated(_that.email,_that.role,_that.cookie);}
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>({TResult? Function()?  guest,TResult? Function( String email,  String role,  String cookie)?  authenticated,}) {final _that = this;
switch (_that) {
case GuestSession() when guest != null:
return guest();case AuthenticatedSession() when authenticated != null:
return authenticated(_that.email,_that.role,_that.cookie);case _:
  return null;

}
}

}

/// @nodoc


class GuestSession implements AuthSession {
  const GuestSession();
  






@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is GuestSession);
}


@override
int get hashCode => runtimeType.hashCode;

@override
String toString() {
  return 'AuthSession.guest()';
}


}




/// @nodoc


class AuthenticatedSession implements AuthSession {
  const AuthenticatedSession({required this.email, required this.role, required this.cookie});
  

 final  String email;
 final  String role;
 final  String cookie;

/// Create a copy of AuthSession
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AuthenticatedSessionCopyWith<AuthenticatedSession> get copyWith => _$AuthenticatedSessionCopyWithImpl<AuthenticatedSession>(this, _$identity);



@override
bool operator ==(Object other) {
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AuthenticatedSession&&(identical(other.email, email) || other.email == email)&&(identical(other.role, role) || other.role == role)&&(identical(other.cookie, cookie) || other.cookie == cookie));
}


@override
int get hashCode => Object.hash(runtimeType,email,role,cookie);

@override
String toString() {
  return 'AuthSession.authenticated(email: $email, role: $role, cookie: $cookie)';
}


}

/// @nodoc
abstract mixin class $AuthenticatedSessionCopyWith<$Res> implements $AuthSessionCopyWith<$Res> {
  factory $AuthenticatedSessionCopyWith(AuthenticatedSession value, $Res Function(AuthenticatedSession) _then) = _$AuthenticatedSessionCopyWithImpl;
@useResult
$Res call({
 String email, String role, String cookie
});




}
/// @nodoc
class _$AuthenticatedSessionCopyWithImpl<$Res>
    implements $AuthenticatedSessionCopyWith<$Res> {
  _$AuthenticatedSessionCopyWithImpl(this._self, this._then);

  final AuthenticatedSession _self;
  final $Res Function(AuthenticatedSession) _then;

/// Create a copy of AuthSession
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') $Res call({Object? email = null,Object? role = null,Object? cookie = null,}) {
  return _then(AuthenticatedSession(
email: null == email ? _self.email : email // ignore: cast_nullable_to_non_nullable
as String,role: null == role ? _self.role : role // ignore: cast_nullable_to_non_nullable
as String,cookie: null == cookie ? _self.cookie : cookie // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
