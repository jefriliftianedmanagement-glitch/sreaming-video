// Link upload sementara ke Backblaze, khusus admin
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export default async (req) => {
  const e = process.env;
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const db = createClient(e.SUPABASE_URL, e.SUPABASE_KEY, {
    global: { headers: { Authorization: 'Bearer ' + token } }, auth: { persistSession: false } });
  const { data } = token ? await db.auth.getUser(token) : { data: null };
  if (!data?.user) return Response.json({ error: 'Silakan login dulu.' }, { status: 401 });
  const { data: me } = await db.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  if (me?.role !== 'admin') return Response.json({ error: 'Khusus admin.' }, { status: 403 });

  const name = new URL(req.url).searchParams.get('name') || '';
  if (!/\.mp4$/i.test(name)) return Response.json({ error: 'Hanya file .mp4' }, { status: 400 });
  const key = `video/${Date.now()}-${name.replace(/[^a-z0-9._-]/gi, '_').slice(-80)}`;
  const s3 = new S3Client({
    endpoint: 'https://' + e.B2_ENDPOINT, region: e.B2_ENDPOINT.split('.')[1],
    credentials: { accessKeyId: e.B2_KEY_ID, secretAccessKey: e.B2_APP_KEY },
    requestChecksumCalculation: 'WHEN_REQUIRED',
  });
  const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: e.B2_BUCKET, Key: key, ContentType: 'video/mp4' }), { expiresIn: 3600 });
  return Response.json({ url, key }, { headers: { 'Cache-Control': 'no-store' } });
};

export const config = { path: '/api/upload-url' };
