import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/dio_client.dart';
import '../../../shared/widgets/game_card.dart';
import '../domain/game_entry.dart';
import 'library_controller.dart';

class LibraryPage extends ConsumerWidget {
  const LibraryPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final library = ref.watch(libraryControllerProvider);
    final apiBase = ref.watch(apiBaseProvider);
    return library.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, _) => _Message(
        text: '游戏库加载失败',
        onRetry: () => ref.read(libraryControllerProvider.notifier).refresh(),
      ),
      data: (snapshot) {
        final builtin = snapshot.games.where((game) => game.origin == GameOrigin.builtin).toList();
        final remote = snapshot.games.where((game) => game.origin == GameOrigin.remote).toList();
        return RefreshIndicator(
          onRefresh: () => ref.read(libraryControllerProvider.notifier).refresh(),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
            children: [
              const Text(
                '游戏库',
                style: TextStyle(fontSize: 32, fontWeight: FontWeight.w700, color: Color(0xFFF3EADF)),
              ),
              const SizedBox(height: 8),
              const Text('游客可以直接游玩。登录后，管理员可以打开后台。', style: TextStyle(color: Color(0xFFD6C7B8))),
              if (snapshot.remoteError != null) ...[
                const SizedBox(height: 12),
                Text(snapshot.remoteError!, style: const TextStyle(color: Color(0xFFFFB4A8))),
              ],
              if (snapshot.actionError != null) ...[
                const SizedBox(height: 8),
                Text(snapshot.actionError!, style: const TextStyle(color: Color(0xFFFFB4A8))),
              ],
              if (builtin.isNotEmpty) ...[
                const _SectionTitle('内置'),
                _Grid(
                  games: builtin,
                  apiBase: apiBase,
                  downloading: snapshot.downloading,
                  onOpen: (game) => context.push(playLocation(game)),
                ),
              ],
              const _SectionTitle('服务器'),
              if (remote.isEmpty)
                const Padding(
                  padding: EdgeInsets.only(top: 8),
                  child: Text('还没有可下载的游戏', style: TextStyle(color: Color(0xFFD6C7B8))),
                )
              else
                _Grid(
                  games: remote,
                  apiBase: apiBase,
                  downloading: snapshot.downloading,
                  onOpen: (game) async {
                    if (!game.ready) {
                      await ref.read(libraryControllerProvider.notifier).download(game);
                      return;
                    }
                    if (context.mounted) context.push(playLocation(game));
                  },
                ),
            ],
          ),
        );
      },
    );
  }
}

String playLocation(GameEntry game) {
  return '/play/${game.origin.name}/${Uri.encodeComponent(game.id)}';
}

class _Grid extends StatelessWidget {
  const _Grid({
    required this.games,
    required this.apiBase,
    required this.downloading,
    required this.onOpen,
  });

  final List<GameEntry> games;
  final String apiBase;
  final Set<String> downloading;
  final Future<void> Function(GameEntry game) onOpen;

  @override
  Widget build(BuildContext context) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: games.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        mainAxisSpacing: 12,
        crossAxisSpacing: 12,
        childAspectRatio: 0.78,
      ),
      itemBuilder: (context, index) {
        final game = games[index];
        return GameCard(
          game: game,
          apiBase: apiBase,
          downloading: downloading.contains(game.id),
          onOpen: () => onOpen(game),
        );
      },
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.text);
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 20, bottom: 8),
      child: Text(text, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
    );
  }
}

class _Message extends StatelessWidget {
  const _Message({required this.text, required this.onRetry});
  final String text;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(text),
          const SizedBox(height: 12),
          FilledButton(onPressed: onRetry, child: const Text('重试')),
        ],
      ),
    );
  }
}
