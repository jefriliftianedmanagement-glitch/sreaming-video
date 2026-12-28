// Jalankan SEKALI di komputer: node setup-cors.mjs  (kunci tidak disimpan di mana pun)
import { createInterface } from 'node:readline/promises';
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q) => (await rl.question(q)).trim();
const keyId = await ask('Master keyID: ');
const key = await ask('Master applicationKey: ');
const bucketName = await ask('Nama bucket: ');
const site = (await ask('Alamat website (https://xxx.netlify.app): ')).replace(/\/+$/, '');
rl.close();
const check = async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.message); return d; };
const auth = await check(await fetch('https://api.backblazeb2.com/b2api/v3/b2_authorize_account',
  { headers: { Authorization: 'Basic ' + Buffer.from(keyId + ':' + key).toString('base64') } }));
const api = (op, body) => fetch(`${auth.apiInfo.storageApi.apiUrl}/b2api/v3/${op}`,
  { method: 'POST', headers: { Authorization: auth.authorizationToken }, body: JSON.stringify(body) }).then(check);
const { buckets } = await api('b2_list_buckets', { accountId: auth.accountId, bucketName });
if (!buckets.length) throw new Error('Bucket tidak ditemukan.');
await api('b2_update_bucket', { accountId: auth.accountId, bucketId: buckets[0].bucketId, corsRules: [{
  corsRuleName: 'webUpload', allowedOrigins: [site, 'http://localhost:8888'],
  allowedOperations: ['s3_put', 's3_get', 's3_head'], allowedHeaders: ['*'], exposeHeaders: ['etag'], maxAgeSeconds: 3600 }] });
console.log('Berhasil: upload dari ' + site + ' sudah diizinkan.');
