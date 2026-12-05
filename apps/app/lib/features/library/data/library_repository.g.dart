// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'library_repository.dart';

// **************************************************************************
// RiverpodGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, type=warning

@ProviderFor(documentsPath)
final documentsPathProvider = DocumentsPathProvider._();

final class DocumentsPathProvider
    extends $FunctionalProvider<AsyncValue<String>, String, FutureOr<String>>
    with $FutureModifier<String>, $FutureProvider<String> {
  DocumentsPathProvider._()
    : super(
        from: null,
        argument: null,
        retry: null,
        name: r'documentsPathProvider',
        isAutoDispose: false,
        dependencies: null,
        $allTransitiveDependencies: null,
      );

  @override
  String debugGetCreateSourceHash() => _$documentsPathHash();

  @$internal
  @override
  $FutureProviderElement<String> $createElement($ProviderPointer pointer) =>
      $FutureProviderElement(pointer);

  @override
  FutureOr<String> create(Ref ref) {
    return documentsPath(ref);
  }
}

String _$documentsPathHash() => r'49d30b7ea97c7f3abce7e47a399848cf03622dba';

@ProviderFor(libraryRepository)
final libraryRepositoryProvider = LibraryRepositoryProvider._();

final class LibraryRepositoryProvider
    extends
        $FunctionalProvider<
          AsyncValue<LibraryRepository>,
          LibraryRepository,
          FutureOr<LibraryRepository>
        >
    with
        $FutureModifier<LibraryRepository>,
        $FutureProvider<LibraryRepository> {
  LibraryRepositoryProvider._()
    : super(
        from: null,
        argument: null,
        retry: null,
        name: r'libraryRepositoryProvider',
        isAutoDispose: false,
        dependencies: null,
        $allTransitiveDependencies: null,
      );

  @override
  String debugGetCreateSourceHash() => _$libraryRepositoryHash();

  @$internal
  @override
  $FutureProviderElement<LibraryRepository> $createElement(
    $ProviderPointer pointer,
  ) => $FutureProviderElement(pointer);

  @override
  FutureOr<LibraryRepository> create(Ref ref) {
    return libraryRepository(ref);
  }
}

String _$libraryRepositoryHash() => r'0cbe7be493622c041096fa3ac03414b827e0f869';
