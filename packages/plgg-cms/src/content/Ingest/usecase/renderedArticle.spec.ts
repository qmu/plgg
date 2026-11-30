import { test, check, toBe } from "plgg-test";
import { isOk } from "plgg";
import { renderedArticle } from "plgg-cms/content/Ingest/usecase/renderedArticle";
test("only visible release text and headings survive", () => {
  const r = renderedArticle(
    '<nav>private</nav><main class="vp-doc"><h1>A &amp; B</h1><p>text<span hidden>private</span></p><!--private--></main>',
  );
  return check(
    isOk(r) &&
      r.content.body === "A & B\ntext" &&
      r.content.headings.join() === "A & B",
    toBe(true),
  );
});
