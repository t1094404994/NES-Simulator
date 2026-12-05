import 'package:riverpod_annotation/riverpod_annotation.dart';

import '../../../core/error/app_failure.dart';
import '../../../core/error/failure_message.dart';
import '../data/library_repository.dart';
import '../domain/game_entry.dart';

part 'library_controller.g.dart';

class LibrarySnapshot {
  const LibrarySnapshot({
    required this.games,
    this.remoteError,
    this.downloading = const {},
    this.actionError,
  });

  final List<GameEntry> games;
  final String? remoteError;
  final Set<String> downloading;
  final String? actionError;

  LibrarySnapshot copyWith({
    List<GameEntry>? games,
    String? remoteError,
    Set<String>? downloading,
    String? actionError,
    bool clearAction = false,
  }) {
    return LibrarySnapshot(
      games: games ?? this.games,
      remoteError: remoteError ?? this.remoteError,
      downloading: downloading ?? this.downloading,
      actionError: clearAction ? null : actionError ?? this.actionError,
    );
  }
}

@Riverpod(keepAlive: true)
class LibraryController extends _$LibraryController {
  @override
  Future<LibrarySnapshot> build() async {
    final repository = await ref.watch(libraryRepositoryProvider.future);
    final loaded = await repository.load();
    return LibrarySnapshot(games: loaded.games, remoteError: loaded.remoteError);
  }

  Future<void> refresh() async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      final repository = await ref.read(libraryRepositoryProvider.future);
      final loaded = await repository.load();
      return LibrarySnapshot(games: loaded.games, remoteError: loaded.remoteError);
    });
  }

  Future<void> download(GameEntry game) async {
    final current = state.asData?.value;
    if (current == null || game.ready || current.downloading.contains(game.id)) return;
    state = AsyncData(
      current.copyWith(downloading: {...current.downloading, game.id}, clearAction: true),
    );
    try {
      final repository = await ref.read(libraryRepositoryProvider.future);
      final path = await repository.download(game.id);
      final latest = state.asData?.value ?? current;
      state = AsyncData(
        latest.copyWith(
          games: [
            for (final item in latest.games)
              if (item.id == game.id && item.origin == game.origin)
                item.copyWith(localPath: path, ready: true)
              else
                item,
          ],
          downloading: {...latest.downloading}..remove(game.id),
          clearAction: true,
        ),
      );
    } catch (error) {
      final latest = state.asData?.value ?? current;
      final pending = {...latest.downloading}..remove(game.id);
      state = AsyncData(
        latest.copyWith(
          downloading: pending,
          actionError: error is AppFailure ? failureMessage(error) : '下载失败',
        ),
      );
    }
  }
}
