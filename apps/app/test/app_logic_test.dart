import 'package:flutter_test/flutter_test.dart';
import 'package:nes_core/nes_buttons.dart';
import 'package:nes_core/nes_status.dart';
import 'package:nes_simulator/app/config/app_config.dart';
import 'package:nes_simulator/app/router/auth_redirect.dart';
import 'package:nes_simulator/core/error/app_failure.dart';
import 'package:nes_simulator/core/error/failure_message.dart';
import 'package:nes_simulator/core/network/cookie.dart';
import 'package:nes_simulator/features/library/domain/game_entry.dart';
import 'package:nes_simulator/features/play/domain/play_pace.dart';

void main() {
  test('admin route stays open for guests until auth finishes', () {
    expect(
      redirectForAuth(loading: true, guest: true, role: null, path: '/admin'),
      isNull,
    );
    expect(
      redirectForAuth(loading: false, guest: true, role: null, path: '/admin'),
      '/login?from=/admin',
    );
    expect(
      redirectForAuth(loading: false, guest: false, role: 'player', path: '/admin'),
      '/forbidden',
    );
    expect(
      redirectForAuth(loading: false, guest: false, role: 'admin', path: '/admin'),
      isNull,
    );
    expect(
      redirectForAuth(loading: false, guest: true, role: null, path: '/'),
      isNull,
    );
  });

  test('library merge keeps builtin games and marks downloads', () {
    final merged = mergeLibrary(
      builtin: const [
        GameEntry(
          id: 'metal-gear',
          title: 'Metal Gear',
          titleEn: 'Metal Gear',
          origin: GameOrigin.builtin,
          romAsset: 'assets/builtin/metal-gear.nes',
        ),
      ],
      remote: const [
        GameEntry(id: 'remote-1', title: '远程', titleZh: '远程', origin: GameOrigin.remote),
      ],
      downloads: const {'remote-1': '/tmp/remote-1.nes', 'only-file': '/tmp/only-file.nes'},
    );

    expect(merged.map((game) => game.id), ['metal-gear', 'remote-1', 'only-file']);
    expect(merged[0].ready, isTrue);
    expect(merged[1].ready, isTrue);
    expect(merged[1].localPath, '/tmp/remote-1.nes');
    expect(merged[2].title, 'only-file');
    expect(displayTitle(merged[1]), '远程');
  });

  test('pad codes match the C ABI order', () {
    expect(padButtonCode(PadButton.a), 0);
    expect(padButtonCode(PadButton.b), 1);
    expect(padButtonCode(PadButton.select), 2);
    expect(padButtonCode(PadButton.start), 3);
    expect(padButtonCode(PadButton.up), 4);
    expect(padButtonCode(PadButton.down), 5);
    expect(padButtonCode(PadButton.left), 6);
    expect(padButtonCode(PadButton.right), 7);
  });

  test('http failures become typed app failures', () {
    expect(failureFromStatus(401, ''), const AppFailure.unauthorized());
    expect(
      failureFromStatus(403, 'forbidden'),
      const AppFailure.forbidden('forbidden'),
    );
    expect(
      failureFromStatus(500, 'boom'),
      const AppFailure.business(code: '500', message: 'boom'),
    );
    expect(failureFromStatus(200, ''), isNull);
    expect(failureMessage(const AppFailure.unauthorized()), '邮箱或密码不正确');
    expect(
      nesResultMessage(NesResult.unsupportedRom, ''),
      '暂不支持这个 ROM 的 Mapper',
    );
    expect(nesResultMessage(NesResult.internalError, 'ppu'), 'ppu');
  });

  test('audio pacing waits only when the ring is ahead of the lead', () {
    expect(shouldWaitForAudio(nesSamplesPerFrame * nesAudioLeadFrames), isFalse);
    expect(shouldWaitForAudio(nesSamplesPerFrame * nesAudioLeadFrames + 1), isTrue);
  });

  test('session cookie and api base parsing', () {
    expect(readSessionCookie(['nes_admin=abc; Path=/; HttpOnly']), 'abc');
    expect(readSessionCookie(['other=1']), isNull);
    expect(
      normalizeApiBase('http://127.0.0.1:3000/api/', fallback: 'fallback'),
      'http://127.0.0.1:3000',
    );
    expect(normalizeApiBase('   ', fallback: 'https://www.nes-simulator.com'), 'https://www.nes-simulator.com');
    expect(validateApiBase('ftp://files.example'), isNotNull);
    expect(adminWebUrl('https://www.nes-simulator.com'), 'https://www.nes-simulator.com/admin/');
  });
}
