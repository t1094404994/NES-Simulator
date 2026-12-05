// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'library_controller.dart';

// **************************************************************************
// RiverpodGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, type=warning

@ProviderFor(LibraryController)
final libraryControllerProvider = LibraryControllerProvider._();

final class LibraryControllerProvider
    extends $AsyncNotifierProvider<LibraryController, LibrarySnapshot> {
  LibraryControllerProvider._()
    : super(
        from: null,
        argument: null,
        retry: null,
        name: r'libraryControllerProvider',
        isAutoDispose: false,
        dependencies: null,
        $allTransitiveDependencies: null,
      );

  @override
  String debugGetCreateSourceHash() => _$libraryControllerHash();

  @$internal
  @override
  LibraryController create() => LibraryController();
}

String _$libraryControllerHash() => r'da1afcc1320922249f30ec8cdbcd21420a8b22b1';

abstract class _$LibraryController extends $AsyncNotifier<LibrarySnapshot> {
  FutureOr<LibrarySnapshot> build();
  @$mustCallSuper
  @override
  void runBuild() {
    final ref = this.ref as $Ref<AsyncValue<LibrarySnapshot>, LibrarySnapshot>;
    final element =
        ref.element
            as $ClassProviderElement<
              AnyNotifier<AsyncValue<LibrarySnapshot>, LibrarySnapshot>,
              AsyncValue<LibrarySnapshot>,
              Object?,
              Object?
            >;
    element.handleCreate(ref, build);
  }
}
