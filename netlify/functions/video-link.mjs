// Memberi link video sementara (1 jam) hanya kepada yang berhak
import { createClient } from '@supabase/supabase-js';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export default async (req) => {
  const e = process.env;
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!token) return reply(401, { error: 'Silakan login dulu.' });
  const q = new URL(req.url).searchParams;
  const id = Number(q.get('id'));
  if (!Number.isInteger(id) || id < 1) return reply(400, { error: 'ID video tidak valid.' });

  // memakai token user, jadi aturan keamanan (RLS) tetap berlaku
  const db = createClient(e.SUPABASE_URL, e.SUPABASE_KEY, {
    global: { headers: { Authorization: 'Bearer ' + token } },
    auth: { persistSession: false },
  });
  const { data: auth } = await db.auth.getUser(token);
  if (!auth?.user) return reply(401, { error: 'Sesi tidak valid, login ulang.' });
  const uid = auth.user.id;

  const { data: video } = await db.from('videos').select('is_vip, file_key, allow_download').eq('id', id).maybeSingle();
  if (!video) return reply(404, { error: 'Video tidak ditemukan.' });
  const { data: me } = await db.from('profiles').select('role').eq('id', uid).maybeSingle();
  if (me?.role !== 'admin') {
    if (q.has('download') && !video.allow_download) return reply(403, { error: 'Video ini tidak bisa diunduh.' });
    if (video.is_vip) {
      const { data: paid } = await db.from('orders').select('id')
        .eq('video_id', id).eq('user_id', uid).eq('status', 'approved').limit(1);
      if (!paid?.length) return reply(403, { error: 'Video ini belum Anda beli.' });
    }
  }

  const s3 = new S3Client({
    endpoint: 'https://' + e.B2_ENDPOINT,
    region: e.B2_ENDPOINT.split('.')[1],
    credentials: { accessKeyId: e.B2_KEY_ID, secretAccessKey: e.B2_APP_KEY },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  const url = await getSignedUrl(s3, new GetObjectCommand({
    Bucket: e.B2_BUCKET,
    Key: video.file_key,
    ResponseContentDisposition: q.has('download') ? 'attachment' : undefined,
  }), { expiresIn: 3600 });
  return reply(200, { url });
};

export const config = { path: '/api/video-link' };
