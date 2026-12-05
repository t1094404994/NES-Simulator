import 'package:freezed_annotation/freezed_annotation.dart';

part 'remote_game.freezed.dart';
part 'remote_game.g.dart';

@freezed
abstract class RemoteGame with _$RemoteGame {
  const factory RemoteGame({
    required String id,
    required String title,
    @Default('') String titleZh,
    @Default('') String titleEn,
    String? slug,
    @Default('') String coverUrl,
    @Default(0) int createdAt,
    @Default(0) int updatedAt,
  }) = _RemoteGame;

  factory RemoteGame.fromJson(Map<String, dynamic> json) => _$RemoteGameFromJson(json);
}
