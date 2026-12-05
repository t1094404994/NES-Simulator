import 'package:flutter/material.dart';

import '../../app/config/app_config.dart';
import '../../features/library/domain/game_entry.dart';

class GameCard extends StatelessWidget {
  const GameCard({
    required this.game,
    required this.apiBase,
    required this.downloading,
    required this.onOpen,
    super.key,
  });

  final GameEntry game;
  final String apiBase;
  final bool downloading;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: const Color(0xFF2C241E),
      borderRadius: BorderRadius.circular(16),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: downloading ? null : onOpen,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(child: _Cover(game: game, apiBase: apiBase)),
            Padding(
              padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      displayTitle(game),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Color(0xFFF3EADF), fontWeight: FontWeight.w600),
                    ),
                  ),
                  if (downloading)
                    const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  else if (!game.ready)
                    const Icon(Icons.download, size: 18, color: Color(0xFFF3EADF)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Cover extends StatelessWidget {
  const _Cover({required this.game, required this.apiBase});

  final GameEntry game;
  final String apiBase;

  @override
  Widget build(BuildContext context) {
    final asset = game.coverAsset;
    if (asset != null && asset.isNotEmpty) {
      return Image.asset(asset, fit: BoxFit.cover);
    }
    final url = resolveCoverUrl(apiBase, game.coverUrl ?? '');
    if (url.isEmpty) {
      return const ColoredBox(
        color: Color(0xFF1A120E),
        child: Icon(Icons.videogame_asset, color: Color(0xFFF3EADF)),
      );
    }
    return Image.network(
      url,
      fit: BoxFit.cover,
      errorBuilder: (_, _, _) => const ColoredBox(color: Color(0xFF1A120E)),
    );
  }
}
