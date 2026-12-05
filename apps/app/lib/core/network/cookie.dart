String? readSessionCookie(List<String>? lines) {
  if (lines == null) return null;
  for (final line in lines) {
    final first = line.split(';').first.trim();
    const prefix = 'nes_admin=';
    if (!first.startsWith(prefix)) continue;
    final value = first.substring(prefix.length);
    if (value.isNotEmpty) return value;
  }
  return null;
}
