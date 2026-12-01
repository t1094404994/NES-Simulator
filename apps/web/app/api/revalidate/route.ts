import { revalidateTag } from 'next/cache';

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get('x-revalidate-secret') !== secret) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  revalidateTag('games');
  return Response.json({ ok: true });
}
