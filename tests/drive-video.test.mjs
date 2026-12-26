import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDriveLink, driveVideoResponse, DRIVE_CHUNK } from '../local-test/drive-video.mjs';
const id = 'drive_video_test_123456789',
  request = (range, method = 'GET') =>
    new Request('http://localhost/api/drive-video?id=' + id, {
      method,
      headers: range ? { Range: range } : {},
    });
test('Drive share links normalize IDs/resource keys and reject untrusted URLs', () => {
  assert.equal(
    parseDriveLink('https://drive.google.com/file/d/' + id + '/view?usp=sharing').id,
    id,
  );
  assert.equal(
    parseDriveLink('https://drive.google.com/open?id=' + id + '&resourcekey=key_123').resourcekey,
    'key_123',
  );
  for (const url of [
    'http://drive.google.com/file/d/' + id,
    'https://evil.test/file/d/' + id,
    'https://drive.google.com.evil.test/open?id=' + id,
    'https://drive.google.com/drive/folders/' + id,
    'https://name:pass@drive.google.com/open?id=' + id,
    'javascript:alert(1)',
  ])
    assert.equal(parseDriveLink(url), null);
});
test('streaming responses clamp open ranges to a serverless-safe chunk', async () => {
  let range;
  const r = await driveVideoResponse(request('bytes=0-'), {
    fetcher: async (u, o) => {
      range = o.headers.Range;
      return new Response(new Uint8Array(DRIVE_CHUNK), {
        status: 206,
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Range': `bytes 0-${DRIVE_CHUNK - 1}/${DRIVE_CHUNK * 2}`,
        },
      });
    },
  });
  assert.equal(range, `bytes=0-${DRIVE_CHUNK - 1}`);
  assert.equal(r.status, 206);
  assert.equal((await r.arrayBuffer()).byteLength, DRIVE_CHUNK);
});
test('seek ranges and HEAD preserve media headers', async () => {
  const r = await driveVideoResponse(request('bytes=10-19', 'HEAD'), {
    fetcher: async () =>
      new Response(new Uint8Array(10), {
        status: 206,
        headers: { 'Content-Type': 'video/webm', 'Content-Range': 'bytes 10-19/100' },
      }),
  });
  assert.equal(r.headers.get('Content-Length'), '10');
  assert.equal(r.headers.get('Content-Range'), 'bytes 10-19/100');
  assert.equal((await r.arrayBuffer()).byteLength, 0);
});
test('rejects login pages, ignored ranges and malformed or oversized responses', async () => {
  await assert.rejects(
    driveVideoResponse(request(), {
      fetcher: async () =>
        new Response('<html>login</html>', { headers: { 'Content-Type': 'text/html' } }),
    }),
    (e) => e.code === 'DRIVE_NOT_PUBLIC',
  );
  await assert.rejects(
    driveVideoResponse(request(), {
      fetcher: async () =>
        new Response(new Uint8Array(3), { headers: { 'Content-Type': 'video/mp4' } }),
    }),
    (e) => e.code === 'DRIVE_RANGE_UNAVAILABLE',
  );
  const r = await driveVideoResponse(request('bytes=0-2'), {
    fetcher: async () =>
      new Response(new Uint8Array(4), {
        status: 206,
        headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-2/100' },
      }),
  });
  await assert.rejects(r.arrayBuffer(), /LENGTH_MISMATCH/);
});
test('only follows Google download redirects, without credentials', async () => {
  let count = 0;
  await assert.rejects(
    driveVideoResponse(request(), {
      fetcher: async () => {
        count++;
        return new Response(null, {
          status: 302,
          headers: { Location: 'http://127.0.0.1/private' },
        });
      },
    }),
    (e) => e.code === 'DRIVE_REDIRECT_REJECTED',
  );
  assert.equal(count, 1);
});
test('rejects multiple/invalid ranges and preserves unsatisfiable-range status', async () => {
  for (const range of ['bytes=0-2,4-6', 'bytes=9-1', 'bytes=-100', 'bytes=9007199254740992-'])
    await assert.rejects(
      driveVideoResponse(request(range), {
        fetcher: () => {
          throw Error('must not fetch');
        },
      }),
      (e) => e.code === 'INVALID_RANGE',
    );
  const r = await driveVideoResponse(request('bytes=100-'), {
    fetcher: async () =>
      new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */100' } }),
  });
  assert.equal(r.status, 416);
  assert.equal(r.headers.get('Content-Range'), 'bytes */100');
});

test('audio links accept audio MIME only with explicit audio mode', async () => {
  const options = {
    fetcher: async () =>
      new Response(new Uint8Array(4), {
        status: 206,
        headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': 'bytes 0-3/4' },
      }),
  };
  await assert.rejects(
    driveVideoResponse(request('bytes=0-3'), options),
    (e) => e.code === 'DRIVE_NOT_PUBLIC',
  );
  const r = await driveVideoResponse(
    new Request('http://local/api/drive-video?id=' + id + '&audio=1'),
    options,
  );
  assert.equal(r.headers.get('Content-Type'), 'audio/mpeg');
  assert.equal((await r.arrayBuffer()).byteLength, 4);
});

test('Cloudflare handler reports upstream failures as 424 so the edge keeps the JSON code', async () => {
  const { onRequest } = await import('../functions/api/drive-video.js');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response('<html>', { status: 403, headers: { 'Content-Type': 'text/html' } });
  try {
    const r = await onRequest({
      request: new Request('https://x.test/api/drive-video?id=AAAAAAAAAAAAAAAAAAAA'),
    });
    assert.equal(r.status, 424);
    assert.deepEqual(await r.json(), { error: 'DRIVE_NOT_PUBLIC' });
    const bad = await onRequest({ request: new Request('https://x.test/api/drive-video?id=x') });
    assert.equal(bad.status, 400);
  } finally {
    globalThis.fetch = realFetch;
  }
});
test('images are only proxied when the caller asks for an image (presenting mode)', async () => {
  const png = () =>
    new Response(new Uint8Array(10), {
      status: 206,
      headers: { 'Content-Type': 'image/png', 'Content-Range': 'bytes 0-9/10' },
    });
  await assert.rejects(driveVideoResponse(request('bytes=0-'), { fetcher: async () => png() }));
  const image = new Request('http://localhost/api/drive-video?id=' + id + '&image=1', {
    headers: { Range: 'bytes=0-' },
  });
  const r = await driveVideoResponse(image, { fetcher: async () => png() });
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Type'), 'image/png');
});

test('accepts share links from a second account or a school domain', () => {
  const id = 'abcDEF_1234567890';
  for (const link of [
    `https://drive.google.com/file/u/1/d/${id}/view?usp=drive_link`,
    `https://drive.google.com/a/school.edu.sa/file/d/${id}/view`,
    `https://drive.google.com/u/0/uc?id=${id}&export=download`,
  ])
    assert.equal(parseDriveLink(link)?.url, `https://drive.google.com/file/d/${id}/view`, link);
  for (const link of [
    `https://drive.google.com/x/file/d/${id}/view`,
    `https://drive.google.com/file/u/one/d/${id}/view`,
  ])
    assert.equal(parseDriveLink(link), null, link);
});

test('audio mode tells a private file from another kind of file, and passes the file name on', async () => {
  const answer = (type, disposition) => ({
    fetcher: async () =>
      new Response(new Uint8Array(1), {
        status: type === 'text/html' ? 200 : 206,
        headers: {
          'Content-Type': type,
          'Content-Range': 'bytes 0-0/9',
          ...(disposition ? { 'Content-Disposition': disposition } : {}),
        },
      }),
  });
  const audio = () =>
    new Request('http://localhost/api/drive-video?audio=1&id=abcDEF_1234567890', {
      headers: { Range: 'bytes=0-0' },
    });
  for (const [type, code] of [
    ['text/html', 'DRIVE_NOT_PUBLIC'],
    ['video/mp4', 'DRIVE_NOT_AUDIO'],
  ])
    await assert.rejects(driveVideoResponse(audio(), answer(type)), (e) => e.code === code);
  const name = async (disposition) =>
    (await driveVideoResponse(audio(), answer('audio/mpeg', disposition))).headers.get(
      'X-File-Name',
    );
  assert.equal(
    await name(`attachment; filename="_.mp3"; filename*=UTF-8''${encodeURIComponent('نشيد.mp3')}`),
    encodeURIComponent('نشيد.mp3'),
  );
  assert.equal(await name('attachment; filename="calm.mp3"'), 'calm.mp3');
  assert.equal(await name("attachment; filename*=UTF-8''%E0%A4%A"), null);
  assert.equal(await name(''), null);
});
