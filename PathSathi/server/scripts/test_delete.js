'use strict';
require('dotenv').config();
const http = require('http');

function req(method, path, token, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const options = {
      hostname: 'localhost', port: 3000, path, method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
      },
    };
    const r = http.request(options, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
        catch { resolve({ status: res.statusCode, body: raw }); }
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  // login
  const login = await req('POST', '/api/auth/login', null, { email: 'rahim@example.com', password: 'password123' });
  const token = login.body.token;
  console.log('login ok:', !!token);

  // create test post
  const created = await req('POST', '/api/posts', token, {
    title: 'Delete test post', subject: 'Chemistry', classLevel: 'HSC',
    area: 'Uttara', daysPerWeek: 3, minSalary: 2000, maxSalary: 4000,
    description: 'This post will be deleted as a test.',
  });
  console.log('created:', created.status, created.body.id);
  const postId = created.body.id;

  // appears in mine
  const before = await req('GET', '/api/posts/mine', token, null);
  console.log('mine before delete:', before.body.length);

  // delete it
  const del = await req('DELETE', `/api/posts/${postId}`, token, null);
  console.log('DELETE status:', del.status, '(expect 204)');

  // gone from mine
  const after = await req('GET', '/api/posts/mine', token, null);
  console.log('mine after delete:', after.body.length);
  console.log('disappeared:', before.body.length - after.body.length === 1 ? 'YES' : 'NO');

  // 404 on someone else's post
  const priya = await req('POST', '/api/auth/login', null, { email: 'priya@example.com', password: 'password123' });
  const priyaMine = await req('GET', '/api/posts/mine', priya.body.token, null);
  const priyaPostId = priyaMine.body[0]?.id;
  if (priyaPostId) {
    const r404 = await req('DELETE', `/api/posts/${priyaPostId}`, token, null);
    console.log('DELETE other post:', r404.status, '(expect 404)');
  }

  // 401 no token
  const r401 = await req('DELETE', `/api/posts/${postId}`, null, null);
  console.log('DELETE no token:', r401.status, '(expect 401)');
})().catch(console.error);
