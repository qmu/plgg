import { type SoftStr } from "plgg";
import {
  docClass,
  codeCopyClass,
  headingAnchorClass,
} from "plggmatic/Meta/model/classHooks";

const q = (value: SoftStr): SoftStr =>
  JSON.stringify(value);

// a clipboard, and a tick while the copy is fresh
const clipboardIcon =
  '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="5.5" y="1.5" width="8" height="10" rx="1.5"/><path d="M3.5 4.5v8.5a1.5 1.5 0 0 0 1.5 1.5h6"/></svg>';
const tickIcon =
  '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';

/**
 * A clipboard icon on every code block in a document: it
 * puts the block's text on the clipboard, shows a tick
 * for a moment, and goes back to the clipboard. The text is the
 * code element's own text, so line breaks and indentation
 * come across exactly as shown.
 *
 * Built to the shape of the framework's other inline
 * runtimes: dependency-free, every literal from an exported
 * constant, a no-op on a page with no document or no
 * clipboard. Progressive: without it the code still reads
 * and selects. Re-runs safely when a page is swapped in
 * (a block that has its button is skipped). Contains no
 * `</script` sequence; a statement for a host's own script
 * element.
 */
export const codeCopyInitScript: SoftStr =
  "(function(){" +
  "if(!navigator.clipboard){return;}" +
  `var D=${q("." + docClass)},B=${q(codeCopyClass)},` +
  `I=${q(clipboardIcon)},T=${q(tickIcon)};` +
  "function arm(){var ps=document.querySelectorAll(D+' pre');" +
  "for(var i=0;i<ps.length;i++){(function(p){" +
  "if(p.querySelector('.'+B)){return;}" +
  "var b=document.createElement('button');" +
  "b.type='button';b.className=B;b.innerHTML=I;" +
  "b.setAttribute('aria-label','コードをコピー');" +
  "b.addEventListener('click',function(){" +
  "var c=p.querySelector('code')||p;" +
  "navigator.clipboard.writeText(c.innerText).then(function(){" +
  "b.innerHTML=T;b.setAttribute('data-copied','');b.setAttribute('aria-label','コピーしました');" +
  "setTimeout(function(){b.innerHTML=I;b.removeAttribute('data-copied');b.setAttribute('aria-label','コードをコピー');},1600);" +
  "},function(){});});" +
  "p.appendChild(b);})(ps[i]);}}" +
  "arm();document.addEventListener('plgg:columns',arm);" +
  // a heading's anchor copies the heading's link
  `var H=${q("a." + headingAnchorClass)};` +
  "document.addEventListener('click',function(e){" +
  "var a=e.target instanceof Element?e.target.closest(H):null;if(!a){return;}" +
  "e.preventDefault();navigator.clipboard.writeText(a.href).then(function(){" +
  "a.setAttribute('data-copied','');setTimeout(function(){a.removeAttribute('data-copied');},1600);" +
  "},function(){});});" +
  // a page drawn later (a client app, a swapped column)
  // gets its buttons too
  "if(window.MutationObserver&&document.body){" +
  "new MutationObserver(arm).observe(document.body,{childList:true,subtree:true});}" +
  "})();";
