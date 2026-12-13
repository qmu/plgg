import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildOriginMap } from './previewSites.ts';
import {
  previewEmbedders,
  previewPaneFetch,
  rewritePaneOrigins,
} from './previewPaneAssets.ts';

const origins = buildOriginMap(4170);
const site = 'https://plgg.qmu.co.jp';
const first = 'http://localhost:4172';
const second = 'http://localhost:4173';
const asset =
  'http://localhost:4171/en/guide/index.pane.json';

test('preview origin mapping is independent of frame policy', () => {
  assert.deepEqual(
    previewEmbedders(site, origins, true),
    [first, second, 'http://localhost:4174']
  );
  assert.ok(
    previewEmbedders(
      site,
      origins,
      false
    ).includes('https://qmu.co.jp')
  );
});

test('preview pane JSON rewrites only exact URL origins in href fields', () => {
  const source = Buffer.from(
    JSON.stringify({
      title:
        'See https://plgg.qmu.co.jp for details',
      revision: 'opaque',
      children: [
        {
          href: 'https://plggpress.qmu.co.jp/en/?test#here',
        },
        {
          href: 'https://plggpress.qmu.co.jp.other.example/',
        },
        {
          href: 'https://u@plggpress.qmu.co.jp/',
        },
      ],
    })
  );
  assert.deepEqual(
    JSON.parse(
      rewritePaneOrigins(
        source,
        origins
      ).toString('utf8')
    ),
    {
      title:
        'See https://plgg.qmu.co.jp for details',
      revision: 'opaque',
      children: [
        { href: first + '/en/?test#here' },
        {
          href: 'https://plggpress.qmu.co.jp.other.example/',
        },
        {
          href: 'https://u@plggpress.qmu.co.jp/',
        },
      ],
    }
  );
});

test('preview serves rewritten bytes and isolated CORS headers for GET, HEAD, OPTIONS and 304', async () => {
  const dir = mkdtempSync(
    join(tmpdir(), 'pane-preview-')
  );
  const path = join(dir, 'index.pane.json');
  writeFileSync(
    path,
    '{"href":"https://plggpress.qmu.co.jp/en/"}'
  );
  try {
    const fetch = previewPaneFetch(
      previewEmbedders(site, origins, true),
      origins,
      (pathname) =>
        pathname === '/en/guide/index.pane.json'
          ? path
          : undefined
    );
    const request = (
      origin: string,
      method = 'GET',
      extra: Record<string, string> = {}
    ) =>
      fetch(
        new Request(asset, {
          method,
          headers: { Origin: origin, ...extra },
        })
      );

    const a = await request(first);
    const b = await request(second);
    assert.equal(
      a.headers.get(
        'access-control-allow-origin'
      ),
      first
    );
    assert.equal(
      b.headers.get(
        'access-control-allow-origin'
      ),
      second
    );
    assert.deepEqual(await a.json(), {
      href: first + '/en/',
    });
    const denied = await request('null');
    assert.equal(denied.status, 403);
    assert.equal(
      denied.headers.get(
        'access-control-allow-origin'
      ),
      null
    );
    assert.equal(
      (await request(first, 'HEAD')).body,
      null
    );
    assert.equal(
      (
        await request(second, 'OPTIONS', {
          'access-control-request-method': 'HEAD',
        })
      ).status,
      204
    );
    const etag = a.headers.get('etag');
    assert.ok(etag);
    const cached = await request(first, 'GET', {
      'If-None-Match': etag,
    });
    assert.equal(cached.status, 304);
    assert.equal(
      cached.headers.get(
        'access-control-allow-origin'
      ),
      first
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
