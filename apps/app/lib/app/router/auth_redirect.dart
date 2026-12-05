String? redirectForAuth({
  required bool loading,
  required bool guest,
  required String? role,
  required String path,
}) {
  if (path != '/admin') return null;
  if (loading) return null;
  if (guest) return '/login?from=/admin';
  if (role != 'admin') return '/forbidden';
  return null;
}
