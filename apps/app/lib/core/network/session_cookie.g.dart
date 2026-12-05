// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_cookie.dart';

// **************************************************************************
// RiverpodGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, type=warning

@ProviderFor(SessionCookie)
final sessionCookieProvider = SessionCookieProvider._();

final class SessionCookieProvider
    extends $NotifierProvider<SessionCookie, String?> {
  SessionCookieProvider._()
    : super(
        from: null,
        argument: null,
        retry: null,
        name: r'sessionCookieProvider',
        isAutoDispose: false,
        dependencies: null,
        $allTransitiveDependencies: null,
      );

  @override
  String debugGetCreateSourceHash() => _$sessionCookieHash();

  @$internal
  @override
  SessionCookie create() => SessionCookie();

  /// {@macro riverpod.override_with_value}
  Override overrideWithValue(String? value) {
    return $ProviderOverride(
      origin: this,
      providerOverride: $SyncValueProvider<String?>(value),
    );
  }
}

String _$sessionCookieHash() => r'919305f94f4f69a9427d82f0e56396b3122b97f5';

abstract class _$SessionCookie extends $Notifier<String?> {
  String? build();
  @$mustCallSuper
  @override
  void runBuild() {
    final ref = this.ref as $Ref<String?, String?>;
    final element =
        ref.element
            as $ClassProviderElement<
              AnyNotifier<String?, String?>,
              String?,
              Object?,
              Object?
            >;
    element.handleCreate(ref, build);
  }
}
