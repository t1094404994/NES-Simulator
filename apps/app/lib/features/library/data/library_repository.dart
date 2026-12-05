import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:riverpod_annotation/riverpod_annotation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/error/app_failure.dart';
import '../../../core/error/failure_message.dart';
import '../../../core/logger/app_logger.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/nes_api.dart';
import '../../../core/storage/visitor_id.dart';
import '../domain/builtin_record.dart';
import '../domain/game_entry.dart';
import 'remote_game.dart';

part 'library_repository.g.dart';

class LibraryLoad {
  const LibraryLoad({required this.games, this.remoteError});

  final List<GameEntry> games;
  final String? remoteError;
}

class LibraryRepository {
  LibraryRepository({
    required this.api,
    required this.prefs,
    required this.documentsPath,
    required this.logger,
    required this.adoptVisitor,
  });

  final NesApi api;
  final SharedPreferences prefs;
  final Future<String> documentsPath;
  final AppLogger logger;
  final Future<void> Function(String id) adoptVisitor;
  bool _trackedVisit = false;

  Future<LibraryLoad> load() async {
    final builtin = await _builtin();
    final downloads = await _downloads();
    List<RemoteGame> remote = const [];
    String? remoteError;
    try {
      remote = await api.games();
      await prefs.setString(
        'games_cache',
        jsonEncode(remote.map((game) => game.toJson()).toList()),
      );
    } catch (error) {
      remoteError = error is AppFailure ? failureMessage(error) : '暂时无法连接服务器';
      remote = _cachedGames();
      logger.error('game list failed', error: error);
    }
    await _trackVisit();
    return LibraryLoad(
      games: mergeLibrary(
        builtin: builtin,
        remote: [for (final game in remote) _remoteEntry(game)],
        downloads: downloads,
      ),
      remoteError: remoteError,
    );
  }

  Future<String> download(String id) async {
    final root = await documentsPath;
    final name = '${id.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_')}.nes';
    final directory = Directory('$root/roms');
    await directory.create(recursive: true);
    final path = '${directory.path}/$name';
    await api.downloadRom(id, path);
    final index = _readIndex();
    index[id] = name;
    await prefs.setString('downloaded_roms', jsonEncode(index));
    return path;
  }

  Future<void> _trackVisit() async {
    if (_trackedVisit) return;
    _trackedVisit = true;
    try {
      final visitor = await api.trackVisit();
      if (visitor != null) await adoptVisitor(visitor);
    } catch (error) {
      logger.error('track visit failed', error: error);
    }
  }

  Future<List<GameEntry>> _builtin() async {
    try {
      final text = await rootBundle.loadString('assets/builtin/catalog.json');
      final data = jsonDecode(text);
      if (data is! List) return const [];
      return [
        for (final item in data)
          if (item is Map)
            _builtinEntry(BuiltinRecord.fromJson(Map<String, dynamic>.from(item))),
      ];
    } catch (error) {
      logger.error('builtin catalog failed', error: error);
      return const [];
    }
  }

  List<RemoteGame> _cachedGames() {
    final raw = prefs.getString('games_cache');
    if (raw is! String || raw.isEmpty) return const [];
    try {
      final data = jsonDecode(raw);
      if (data is! List) return const [];
      return [
        for (final item in data)
          if (item is Map) RemoteGame.fromJson(Map<String, dynamic>.from(item)),
      ];
    } catch (_) {
      return const [];
    }
  }

  Future<Map<String, String>> _downloads() async {
    final root = await documentsPath;
    final index = _readIndex();
    final ready = <String, String>{};
    for (final entry in index.entries) {
      final path = '$root/roms/${entry.value}';
      if (await File(path).exists()) ready[entry.key] = path;
    }
    return ready;
  }

  Map<String, String> _readIndex() {
    final raw = prefs.getString('downloaded_roms');
    if (raw is! String || raw.isEmpty) return {};
    try {
      final data = jsonDecode(raw);
      if (data is! Map) return {};
      return {
        for (final entry in data.entries)
          if (entry.value is String) entry.key.toString(): entry.value as String,
      };
    } catch (_) {
      return {};
    }
  }

  GameEntry _builtinEntry(BuiltinRecord record) {
    return GameEntry(
      id: record.id,
      title: record.title,
      titleZh: record.titleZh,
      titleEn: record.titleEn,
      origin: GameOrigin.builtin,
      coverAsset: record.coverAsset,
      romAsset: record.romAsset,
      ready: true,
    );
  }

  GameEntry _remoteEntry(RemoteGame game) {
    return GameEntry(
      id: game.id,
      title: game.title,
      titleZh: game.titleZh,
      titleEn: game.titleEn,
      origin: GameOrigin.remote,
      coverUrl: game.coverUrl,
    );
  }
}

@Riverpod(keepAlive: true)
Future<String> documentsPath(Ref ref) async {
  return (await getApplicationDocumentsDirectory()).path;
}

@Riverpod(keepAlive: true)
Future<LibraryRepository> libraryRepository(Ref ref) async {
  return LibraryRepository(
    api: ref.watch(nesApiProvider),
    prefs: ref.watch(sharedPreferencesProvider),
    documentsPath: ref.watch(documentsPathProvider.future),
    logger: ref.watch(appLoggerProvider),
    adoptVisitor: ref.read(visitorIdProvider.notifier).adopt,
  );
}
