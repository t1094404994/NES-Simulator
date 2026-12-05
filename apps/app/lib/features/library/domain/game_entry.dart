import 'package:freezed_annotation/freezed_annotation.dart';

part 'game_entry.freezed.dart';

enum GameOrigin { builtin, remote }

@freezed
abstract class GameEntry with _$GameEntry {
  const factory GameEntry({
    required String id,
    required String title,
    @Default('') String titleZh,
    @Default('') String titleEn,
    required GameOrigin origin,
    String? coverUrl,
    String? coverAsset,
    String? romAsset,
    String? localPath,
    @Default(false) bool ready,
  }) = _GameEntry;
}

String displayTitle(GameEntry game) {
  if (game.titleZh.isNotEmpty) return game.titleZh;
  if (game.titleEn.isNotEmpty) return game.titleEn;
  if (game.title.isNotEmpty) return game.title;
  return game.id;
}

List<GameEntry> mergeLibrary({
  required List<GameEntry> builtin,
  required List<GameEntry> remote,
  required Map<String, String> downloads,
}) {
  final merged = <GameEntry>[for (final game in builtin) game.copyWith(ready: true)];
  final seen = merged.map((game) => game.id).toSet();
  for (final game in remote) {
    if (!seen.add(game.id)) continue;
    final path = downloads[game.id];
    merged.add(game.copyWith(origin: GameOrigin.remote, localPath: path, ready: path != null));
  }
  for (final entry in downloads.entries) {
    if (!seen.add(entry.key)) continue;
    merged.add(
      GameEntry(
        id: entry.key,
        title: entry.key,
        origin: GameOrigin.remote,
        localPath: entry.value,
        ready: true,
      ),
    );
  }
  return merged;
}
