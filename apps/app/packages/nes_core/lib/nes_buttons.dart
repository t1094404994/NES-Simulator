enum PadButton { a, b, select, start, up, down, left, right }

/// Matches `nes_button` in the C ABI.
int padButtonCode(PadButton button) => switch (button) {
  PadButton.a => 0,
  PadButton.b => 1,
  PadButton.select => 2,
  PadButton.start => 3,
  PadButton.up => 4,
  PadButton.down => 5,
  PadButton.left => 6,
  PadButton.right => 7,
};
