// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'nes_api.dart';

// **************************************************************************
// RiverpodGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, type=warning

@ProviderFor(nesApi)
final nesApiProvider = NesApiProvider._();

final class NesApiProvider extends $FunctionalProvider<NesApi, NesApi, NesApi>
    with $Provider<NesApi> {
  NesApiProvider._()
    : super(
        from: null,
        argument: null,
        retry: null,
        name: r'nesApiProvider',
        isAutoDispose: false,
        dependencies: null,
        $allTransitiveDependencies: null,
      );

  @override
  String debugGetCreateSourceHash() => _$nesApiHash();

  @$internal
  @override
  $ProviderElement<NesApi> $createElement($ProviderPointer pointer) =>
      $ProviderElement(pointer);

  @override
  NesApi create(Ref ref) {
    return nesApi(ref);
  }

  /// {@macro riverpod.override_with_value}
  Override overrideWithValue(NesApi value) {
    return $ProviderOverride(
      origin: this,
      providerOverride: $SyncValueProvider<NesApi>(value),
    );
  }
}

String _$nesApiHash() => r'656eda38bfe5219a29c336eb4f8aa8d4eb5ab83a';
