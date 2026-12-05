enum NesResult {
  ok(0),
  invalidArgument(1),
  invalidRom(2),
  unsupportedRom(3),
  noRom(4),
  noBattery(5),
  bufferTooSmall(6),
  invalidSaveSize(7),
  noFrame(8),
  internalError(9),
  outOfMemory(10);

  const NesResult(this.code);
  final int code;

  static NesResult fromCode(int code) {
    for (final result in values) {
      if (result.code == code) return result;
    }
    return NesResult.internalError;
  }
}

String nesResultMessage(NesResult result, String nativeError) => switch (result) {
  NesResult.ok => '',
  NesResult.invalidArgument => '参数无效',
  NesResult.invalidRom => 'ROM 无效',
  NesResult.unsupportedRom => '暂不支持这个 ROM 的 Mapper',
  NesResult.noRom => '还没有载入 ROM',
  NesResult.noBattery => '这个游戏没有电池存档',
  NesResult.bufferTooSmall => '存档缓冲区太小',
  NesResult.invalidSaveSize => '存档大小不匹配',
  NesResult.noFrame => '还没有画面',
  NesResult.internalError => nativeError.isEmpty ? '模拟器内部错误' : nativeError,
  NesResult.outOfMemory => '内存不足',
};
