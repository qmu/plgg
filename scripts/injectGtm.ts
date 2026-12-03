// Post-build step shared by every published documentation
// site: put the Google Tag Manager container into each
// emitted HTML page. The loader fires only on the site's
// production host, so staging, localhost and dev tunnels
// send nothing. Usage:
//   node <repo>/scripts/injectGtm.ts <outDir> <host>
import {
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const GTM_ID = 'GTM-MJJWBSTL';

export const gtmHead = (host: string): string =>
  '<script>(function(){if(location.hostname!==' +
  JSON.stringify(host) +
  ')return;' +
  "(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});" +
  "var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';" +
  "j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;" +
  "f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','" +
  GTM_ID +
  "');})();</script>";

export const gtmNoScript = (): string =>
  '<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=' +
  GTM_ID +
  '" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>';

const GTM_ORIGIN =
  'https://www.googletagmanager.com';

/**
 * A page that declares a frame-src policy would refuse
 * the noscript iframe; name the GTM origin in it.
 */
const allowFrame = (html: string): string =>
  html.replace(
    /(http-equiv="Content-Security-Policy"\s+content=")(frame-src [^"]*)"/g,
    (_m, lead: string, policy: string) =>
      lead +
      (policy.includes(GTM_ORIGIN)
        ? policy
        : policy + ' ' + GTM_ORIGIN) +
      '"'
  );

/** Idempotent: a page already carrying the container is left alone. */
export const injectGtm = (
  html: string,
  host: string
): string => {
  if (html.includes('gtm.js?id=')) return html;
  const loader = gtmHead(host);
  const withHead = /<\/head>/i.test(html)
    ? html.replace(
        /<\/head>/i,
        loader + '</head>'
      )
    : /<meta charset="[^"]*">/i.test(html)
      ? html.replace(
          /<meta charset="[^"]*">/i,
          (m) => m + loader
        )
      : loader + html;
  const withBody = /<body[^>]*>/i.test(withHead)
    ? withHead.replace(
        /<body[^>]*>/i,
        (m) => m + gtmNoScript()
      )
    : withHead + gtmNoScript();
  return allowFrame(withBody);
};

const htmlFiles = (
  dir: string
): ReadonlyArray<string> =>
  readdirSync(dir, {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((f) => f.endsWith('.html'))
    .map((f) => join(dir, f));

const main = (
  args: ReadonlyArray<string>
): void => {
  const [dir, host] = args;
  if (dir === undefined || host === undefined) {
    throw new Error(
      'usage: injectGtm.ts <outDir> <host>'
    );
  }
  const files = htmlFiles(dir);
  for (const file of files) {
    writeFileSync(
      file,
      injectGtm(readFileSync(file, 'utf8'), host)
    );
  }
  console.log(
    'injectGtm: ' +
      files.length +
      ' pages in ' +
      dir +
      ' for ' +
      host
  );
};

if (
  process.argv[1] ===
  fileURLToPath(import.meta.url)
)
  main(process.argv.slice(2));
