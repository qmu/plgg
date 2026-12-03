import { type SoftStr } from "plgg";
import { LIVE_RELOAD_SCRIPT } from "plggpress/framework/DevServer/model/DevChannel";
import {
  NAV_HOOK_SCRIPT,
  VOICE_CLIENT_SCRIPT,
} from "plggpress/framework/DevServer/model/VoiceProtocol";

/**
 * The DEV-ONLY HTML decoration: string-append the dev client
 * scripts just before `</body>` (or at the very end when the
 * document has none). Pure string surgery on rendered HTML
 * OUTPUT — never inside a typed render tree (which would
 * escape the `<script>`), and never in a production `build`
 * path — so a dev client can only ever reach a page the dev
 * server itself served.
 *
 * Two clients, one seam: {@link LIVE_RELOAD_SCRIPT} always,
 * and the voice client only when `voice` is true — i.e. only
 * when this surface actually holds a minter. A keyless
 * `plggpress dev` therefore emits byte-for-byte what it
 * emitted before the assistant existed.
 */
export const decorateDevHtml = (
  html: SoftStr,
  voice: boolean,
): SoftStr =>
  appendToBody(
    html,
    voice
      ? DEV_WORKER_RESET +
          LIVE_RELOAD_SCRIPT +
          NAV_HOOK_SCRIPT +
          VOICE_CLIENT_SCRIPT
      : DEV_WORKER_RESET + LIVE_RELOAD_SCRIPT,
  );

/**
 * The dev server serves no service worker, but a browser
 * may still hold one a built copy of the site installed
 * at this origin; it answers the site's scripts from its
 * cache, so edits never show. This drops every worker and
 * the plggpress caches on each dev page load.
 */
export const DEV_WORKER_RESET: SoftStr =
  "<script>if('serviceWorker'in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister();});});}" +
  "if(window.caches){caches.keys().then(function(ks){ks.forEach(function(k){if(k.indexOf('plggpress-')===0){caches.delete(k);}});});}</script>";

const appendToBody = (
  html: SoftStr,
  scripts: SoftStr,
): SoftStr =>
  html.includes("</body>")
    ? html.replace("</body>", `${scripts}</body>`)
    : html + scripts;
