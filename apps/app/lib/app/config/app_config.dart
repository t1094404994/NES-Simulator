class AppConfig {
  static const defaultApiBase = String.fromEnvironment(
    'API_BASE',
    defaultValue: 'https://www.nes-simulator.com',
  );

  static const sessionCookieName = 'nes_admin';
  static const adminRole = 'admin';
}

String normalizeApiBase(String raw, {required String fallback}) {
  final text = raw.trim();
  if (text.isEmpty) return fallback;
  final withScheme = text.contains('://') ? text : 'http://$text';
  final uri = Uri.tryParse(withScheme);
  if (uri == null || uri.host.isEmpty || (uri.scheme != 'http' && uri.scheme != 'https')) {
    return fallback;
  }
  var path = uri.path;
  if (path.endsWith('/')) path = path.substring(0, path.length - 1);
  if (path.endsWith('/api')) path = path.substring(0, path.length - 4);
  if (path.endsWith('/')) path = path.substring(0, path.length - 1);
  final port = uri.hasPort ? ':${uri.port}' : '';
  return '${uri.scheme}://${uri.host}$port$path';
}

String? validateApiBase(String raw) {
  if (raw.trim().isEmpty) return null;
  final normalized = normalizeApiBase(raw, fallback: '');
  if (normalized.isEmpty) return '请输入 http 或 https 地址';
  return null;
}

String adminWebUrl(String apiBase) => '$apiBase/admin/';

String resolveCoverUrl(String apiBase, String coverUrl) {
  if (coverUrl.isEmpty) return '';
  if (coverUrl.startsWith('http://') || coverUrl.startsWith('https://')) return coverUrl;
  final path = coverUrl.startsWith('/') ? coverUrl : '/$coverUrl';
  return '$apiBase$path';
}
