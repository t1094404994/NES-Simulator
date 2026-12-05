const nesSamplesPerFrame = 735;
const nesAudioLeadFrames = 4;
const nesFrameBytes = 256 * 240 * 4;

bool shouldWaitForAudio(int queuedSamples) =>
    queuedSamples > nesSamplesPerFrame * nesAudioLeadFrames;

String saveFileName(String origin, String id) {
  final safe = id.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
  return '${origin}_$safe.sav';
}
