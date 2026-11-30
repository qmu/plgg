import { type SoftStr } from "plgg";
import {
  docClass,
  codeCopyClass,
} from "plggmatic/Meta/model/classHooks";

const q = (value: SoftStr): SoftStr =>
  JSON.stringify(value);

/**
 * A COPY button on every code block in a document: it puts
 * the block's text on the clipboard, says "コピーしました"
 * for a moment, and goes back to "コピー". The text is the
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
  `var D=${q("." + docClass)},B=${q(codeCopyClass)};` +
  "function arm(){var ps=document.querySelectorAll(D+' pre');" +
  "for(var i=0;i<ps.length;i++){(function(p){" +
  "if(p.querySelector('.'+B)){return;}" +
  "var b=document.createElement('button');" +
  "b.type='button';b.className=B;b.textContent='コピー';" +
  "b.setAttribute('aria-label','コードをコピー');" +
  "b.addEventListener('click',function(){" +
  "var c=p.querySelector('code')||p;" +
  "navigator.clipboard.writeText(c.innerText).then(function(){" +
  "b.textContent='コピーしました';b.setAttribute('data-copied','');" +
  "setTimeout(function(){b.textContent='コピー';b.removeAttribute('data-copied');},1600);" +
  "},function(){});});" +
  "p.appendChild(b);})(ps[i]);}}" +
  "arm();document.addEventListener('plgg:columns',arm);" +
  // a page drawn later (a client app, a swapped column)
  // gets its buttons too
  "if(window.MutationObserver&&document.body){" +
  "new MutationObserver(arm).observe(document.body,{childList:true,subtree:true});}" +
  "})();";
