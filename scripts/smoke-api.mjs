import assert from 'node:assert/strict';

const base = process.env.API_URL || 'http://localhost:8080';
const request = (path, init) => fetch(`${base}/api${path}`, init);
const send = (method, data) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
let createdId;
try {
  const health = await (await request('/health')).json();
  assert.equal(health.status, 'ok'); assert.equal(health.mode, 'live');
  const data = { title: `Smoke test ${Date.now()}`, caption: 'Disposable local API verification', platforms: ['instagram'], format: 'Reels', status: 'draft', scheduled_at: null, media_id: null };
  const created = await request('/posts', send('POST', data)); assert.equal(created.status, 201);
  const post = await created.json(); createdId = post.id; assert.ok(createdId);
  const future = new Date(Date.now() + 86400000).toISOString();
  const updated = await request(`/posts/${createdId}`, send('PUT', { ...data, title: 'Smoke test updated', status: 'planned', scheduled_at: future }));
  assert.equal(updated.status, 200); assert.equal((await updated.json()).status, 'planned');
  const list = await request('/posts', { headers: { Origin: 'http://localhost:8081' } });
  assert.equal(list.headers.get('access-control-allow-origin'), 'http://localhost:8081');
  assert.ok((await list.json()).some(p => p.id === createdId && p.title === 'Smoke test updated'));
  const invalid = await request('/posts', send('POST', { ...data, platforms: ['unknown'] })); assert.equal(invalid.status, 400);
  const providers=await (await request('/integrations')).json();assert.equal(providers.mode,'live');
  const connect = await request('/integrations/tiktok/connect', { method: 'POST' }); assert.equal(connect.status, providers.providers.find(p=>p.id==='tiktok')?.available?200:503);
  const denied=await request(`/posts/${createdId}/publish`,send('POST',{platforms:['instagram'],consent:false}));assert.equal(denied.status,400);
  const metrics = await (await request('/analytics')).json(); assert.equal(metrics.source, 'live'); assert.ok(Array.isArray(metrics.records));
  if(!providers.accounts.length)assert.equal(metrics.records.length,0);
  console.log('PASS: live health, create/update/list, CORS, validation, integration readiness, publish consent, actual-data source');
} finally {
  if (createdId) { const removed = await request(`/posts/${createdId}`, { method: 'DELETE' }); assert.equal(removed.status, 204); console.log('PASS: deleted disposable smoke-test draft'); }
}
