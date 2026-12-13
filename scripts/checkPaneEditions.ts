import {
  existsSync,
  readFileSync,
  readdirSync,
  unlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { joinedTo, qmuSites } from '../sites.ts';

const paneHeaders = (
  dir: string,
  embedders: ReadonlyArray<string>
): void => {
  const file = join(dir, '_headers');
  const lines = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim());
  const expected = [...embedders]
    .sort()
    .join(' ');
  const frame = lines.filter((line) =>
    /^Content-Security-Policy:\s*frame-ancestors 'self' /i.test(
      line
    )
  );
  if (
    frame.length !== 1 ||
    frame[0]
      ?.split(/\s+/)
      .slice(3)
      .sort()
      .join(' ') !== expected ||
    !lines.includes('/*.pane.json') ||
    !lines.includes(
      'Cache-Control: private, no-cache'
    )
  ) {
    throw new Error(
      'Pane delivery policy differs from sites.ts in ' +
        file
    );
  }
};

const reportSizes = (
  root: string,
  edition: string
): void => {
  const dir = join(root, edition);
  const site = readFileSync(
    join(dir, 'site.pane.json')
  );
  const pages = readdirSync(dir, {
    recursive: true,
    encoding: 'utf8',
  })
    .filter(
      (file) =>
        file.endsWith('index.pane.json') &&
        (edition || !file.startsWith('en/'))
    )
    .map((file) => readFileSync(join(dir, file)));
  const largest = Math.max(
    ...pages.map((page) => page.byteLength)
  );
  const largestGzip = Math.max(
    ...pages.map(
      (page) => gzipSync(page).byteLength
    )
  );
  if (
    !pages.length ||
    site.byteLength > 256 * 1024 ||
    largest > 1024 * 1024
  )
    throw new Error(
      'Missing or oversized pane JSON under ' +
        dir
    );
  console.log(
    dir +
      ' pane JSON bytes (raw/gzip): manifest ' +
      site.byteLength +
      '/' +
      gzipSync(site).byteLength +
      ', largest of ' +
      pages.length +
      ' pages ' +
      largest +
      '/' +
      largestGzip
  );
};

const [, , root, origin, stage] = process.argv;
if (
  !root ||
  !origin ||
  !qmuSites.includes(origin) ||
  (stage !== undefined && stage !== '--before-en')
)
  throw new Error(
    'Usage: node scripts/checkPaneEditions.ts <outDir> <site origin> [--before-en]'
  );

if (stage === '--before-en') {
  if (existsSync(join(root, 'en')))
    throw new Error(
      'Root output overlaps the English edition in ' +
        root
    );
} else {
  const { embedders } = joinedTo(origin);
  paneHeaders(root, embedders);
  paneHeaders(join(root, 'en'), embedders);
  reportSizes(root, '');
  reportSizes(root, 'en');
  unlinkSync(join(root, 'en', '_headers'));
}
