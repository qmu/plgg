import { type SoftStr } from "plgg";
import { type Html } from "plgg-view/Html/model/Html";
import { type CssRule } from "plgg-view/Html/model/Attribute";
import { escapeCss } from "plgg-view/Html/usecase/escape";

/**
 * One {@link CssRule} as its stylesheet text. The content-hashed `className` is
 * safe by construction; `selector`/`prop`/`value` are {@link escapeCss}'d — the
 * single serialization chokepoint shared by the SSR fold ({@link collectCss})
 * and the client sheet, so neither can emit a `}`/`</style` breakout even when
 * an author feeds `decl()` untrusted data.
 */
export const renderCssRule = (
  rule: CssRule,
): SoftStr =>
  `.${rule.className}${escapeCss(
    rule.selector,
  )}{${escapeCss(rule.prop)}:${escapeCss(
    rule.value,
  )}}`;

/**
 * A {@link lazy$} node's collected rules, cached by its producer (`fn`) and
 * then its `arg` — a lazy subtree's rules depend on nothing but what `arg`
 * renders to under `fn`, so an unchanged `===` arg reuses the rules collected
 * last time instead of forcing the producer purely to recompute a stylesheet
 * fragment that would come out byte-identical. This is what keeps CSS
 * collection from undoing {@link lazy}'s "skip the rebuild" promise: without
 * it, every `paint()` would re-walk every lazy subtree for its `css()` atoms
 * regardless of whether the client renderer's own diff skipped it. Nesting by
 * `fn` first keeps two call sites that happen to share an `arg` reference
 * (`lazy(headerView, cfg)` and `lazy(footerView, cfg)`) from colliding on one
 * cache entry. Only an object `arg` is a valid inner `WeakMap` key; a
 * primitive `arg` just recomputes every time (rare — `lazy` is meant for a
 * model slice, typically an array or object).
 */
const lazyRuleCache = new WeakMap<
  object,
  WeakMap<object, ReadonlyArray<CssRule>>
>();

/**
 * Adds one node's own {@link CssRule}s and its children's to `into`,
 * depth-first — the direct counterpart to {@link foldHtml}'s traversal,
 * written out here (rather than as a `foldHtml` algebra) specifically so a
 * {@link lazy$} node can be intercepted and memoized by `arg` at EVERY
 * nesting depth, not just the tree's root. This runs over the whole tree on
 * every paint, so one list is filled in place: a tree without `css()` atoms
 * allocates nothing per node.
 */
const addRulesOfNode = <Msg>(
  node: Html<Msg>,
  into: CssRule[],
): void => {
  switch (node.__tag) {
    case "Text":
    case "Raw":
      return;
    case "Element": {
      for (const attribute of node.content
        .attributes)
        if (attribute.__tag === "Css")
          for (const rule of attribute.content
            .rules)
            into.push(rule);
      for (const child of node.content.children)
        addRulesOfNode(child, into);
      return;
    }
    case "Lazy": {
      const { arg, fn, render } = node.content;
      if (typeof arg !== "object" || arg === null)
        return addRulesOfNode(render(), into);
      const cache =
        lazyRuleCache.get(fn) ??
        new WeakMap<object, readonly CssRule[]>();
      const cached = cache.get(arg);
      const rules = cached ?? rulesOfNode(render());
      if (!cached) {
        cache.set(arg, rules);
        lazyRuleCache.set(fn, cache);
      }
      for (const rule of rules) into.push(rule);
      return;
    }
  }
};

const rulesOfNode = <Msg>(
  node: Html<Msg>,
): ReadonlyArray<CssRule> => {
  const rules: CssRule[] = [];
  addRulesOfNode(node, rules);
  return rules;
};

/**
 * Collects the exact {@link CssRule}s an {@link Html} tree's `css()` atoms
 * need, deduped by content-hashed `className` (so an atom used N times yields
 * one rule). Pure; the data form lets the client sheet *accumulate* rules
 * across renders — an atom is immutable by construction (same class, same
 * declaration), so a union is always correct, and rules must outlive a tree
 * that drops them while an exiting node still wears their classes.
 */
export const collectCssRules = <Msg>(
  node: Html<Msg>,
): ReadonlyArray<CssRule> => {
  const unique = rulesOfNode(node).reduce(
    (acc, rule) => acc.set(rule.className, rule),
    new Map<SoftStr, CssRule>(),
  );
  return Array.from(unique.values());
};

/**
 * {@link collectCssRules} rendered as one stylesheet string —
 * `.cls{prop:value}` / `.cls:hover{…}`. SSR-safe: this is what the server
 * injects into `<head>`.
 */
export const collectCss = <Msg>(
  node: Html<Msg>,
): SoftStr =>
  collectCssRules(node)
    .map(renderCssRule)
    .join("");
