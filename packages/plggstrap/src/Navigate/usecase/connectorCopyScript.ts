import { type SoftStr } from "plgg";
import {
  connectorMenuClass,
  connectorCopyClass,
  toasterClass,
  toastClass,
  toastToneClass,
} from "plggstrap/Meta/model/classHooks";

const q = (value: SoftStr): SoftStr =>
  JSON.stringify(value);

/**
 * Wires the connector menu's copy buttons: a press puts
 * the button's value on the clipboard and announces it
 * in the framework's own toast — a success toast in the
 * page's toaster (made once, at the foot of the body,
 * when the page has none), gone after a moment.
 *
 * Built to the shape of the framework's other inline
 * runtimes: dependency-free, every literal from an
 * exported constant, one delegated listener so a menu
 * drawn later works too, a no-op with no clipboard.
 * Progressive: without it each value still selects whole
 * on a click. Contains no `</script` sequence; a statement
 * for a host's own script element.
 */
export const connectorCopyInitScript: SoftStr =
  "(function(){" +
  "if(window.__pmConnectorCopy){return;}" +
  "window.__pmConnectorCopy=1;" +
  `var M=${q("." + connectorMenuClass)},C=${q("." + connectorCopyClass)},` +
  `R=${q(toasterClass)},T=${q(toastClass + " " + toastToneClass("success"))};` +
  "function shelf(){var r=document.querySelector('.'+R);" +
  "if(!r){r=document.createElement('div');r.className=R;" +
  "r.setAttribute('aria-live','polite');document.body.appendChild(r);}return r;}" +
  "function say(m){var t=document.createElement('div');t.className=T;" +
  "t.setAttribute('role','status');var s=document.createElement('span');" +
  "s.textContent=m;t.appendChild(s);shelf().appendChild(t);" +
  "setTimeout(function(){t.remove();},2400);}" +
  // a press outside an open menu, or Escape, lets it go
  "function shut(keep){document.querySelectorAll(M+'[open]').forEach(function(d){" +
  "if(d!==keep){d.removeAttribute('open');}});}" +
  "document.addEventListener('pointerdown',function(e){" +
  "var t=e.target&&e.target.closest?e.target.closest(M):null;shut(t);});" +
  "document.addEventListener('keydown',function(e){if(e.key==='Escape'){shut(null);}});" +
  "document.addEventListener('click',function(e){" +
  "var b=e.target&&e.target.closest?e.target.closest(C):null;if(!b||!navigator.clipboard){return;}" +
  "var menu=b.closest(M);var m=(menu&&menu.getAttribute('data-copied'))||'Copied';" +
  "navigator.clipboard.writeText(b.getAttribute('data-copy')||'')" +
  ".then(function(){say(m);},function(){});});" +
  "})();";
