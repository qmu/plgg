import {
  err,
  invalidError,
  ok,
  type InvalidError,
  type Result,
} from "plgg";
import {
  paneConstants,
  type PaneConstants,
  type PanePage,
  type PaneSite,
} from "plggstrap/Navigate/model/PaneJson";
import {
  makePaneUrls,
  type PaneSiteBinding,
} from "plggstrap/Navigate/usecase/rebasePartnerUrl";

type Fields = Readonly<Record<string, unknown>>;
type PaneUrls = ReturnType<typeof makePaneUrls>;

export const makePaneCodec = (
  constants: PaneConstants,
  urls: PaneUrls,
) => {
  const owns = (
    obj: object,
    key: string,
  ): boolean =>
    Object.prototype.hasOwnProperty.call(
      obj,
      key,
    );

  const record = (
    value: unknown,
  ): value is Fields =>
    typeof value === "object" &&
    value !== null &&
    (Object.getPrototypeOf(value) ===
      Object.prototype ||
      Object.getPrototypeOf(value) === null);

  const shape = (
    value: unknown,
    required: ReadonlyArray<string>,
    optional: ReadonlyArray<string> = [],
  ): value is Fields =>
    record(value) &&
    required.every((key) => owns(value, key)) &&
    Reflect.ownKeys(value).every(
      (key) =>
        typeof key === "string" &&
        (required.includes(key) ||
          optional.includes(key)) &&
        Object.getOwnPropertyDescriptor(
          value,
          key,
        )?.enumerable === true &&
        owns(
          Object.getOwnPropertyDescriptor(
            value,
            key,
          ) ?? {},
          "value",
        ),
    );

  const optional = (
    value: Fields,
    key: string,
    check: (field: unknown) => boolean,
  ): boolean =>
    !owns(value, key) || check(value[key]);

  const list = (
    value: unknown,
    max: number,
    check: (item: unknown) => boolean,
  ): boolean =>
    Array.isArray(value) &&
    value.length <= max &&
    Object.getPrototypeOf(value) ===
      Array.prototype &&
    Reflect.ownKeys(value).length ===
      value.length + 1 &&
    Array.from(
      { length: value.length },
      (_, index) => String(index),
    ).every((key) => {
      const field =
        Object.getOwnPropertyDescriptor(
          value,
          key,
        );
      return (
        field?.enumerable === true &&
        owns(field, "value") &&
        check(field.value)
      );
    });

  const word =
    (max: number) =>
    (value: unknown): value is string =>
      typeof value === "string" &&
      value.length <= max;
  const label = word(512);
  const href = word(4096);
  const enumOf = <T extends string>(
    values: ReadonlyArray<T>,
    value: unknown,
  ): boolean =>
    typeof value === "string" &&
    values.some((entry) => entry === value);
  const hex = (value: unknown): boolean =>
    typeof value === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(value);
  const lang = (value: unknown): boolean =>
    typeof value === "string" &&
    value.length <= 63 &&
    /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/.test(
      value,
    );
  const revision = (value: unknown): boolean =>
    typeof value === "string" &&
    /^[a-f0-9]{64}$/.test(value);

  const link = (value: unknown): boolean =>
    shape(value, ["text", "href", "kind"]) &&
    label(value.text) &&
    href(value.href) &&
    enumOf(constants.linkKinds, value.kind);

  const language = (value: unknown): boolean =>
    shape(
      value,
      ["label", "code", "base", "prompt"],
      ["homeLabel"],
    ) &&
    label(value.label) &&
    lang(value.code) &&
    href(value.base) &&
    urls.directory(value.base) &&
    label(value.prompt) &&
    optional(value, "homeLabel", label);

  const table = (
    keys: ReadonlyArray<string>,
    value: unknown,
  ): boolean =>
    shape(value, keys) &&
    keys.every((key) => hex(value[key]));

  const scheme = (value: unknown): boolean =>
    shape(value, ["palette", "syntax"]) &&
    table(constants.colors, value.palette) &&
    table(constants.syntaxKinds, value.syntax);

  const theme = (value: unknown): boolean =>
    shape(value, ["light", "dark"]) &&
    scheme(value.light) &&
    scheme(value.dark);

  const sidebar = (value: unknown): boolean => {
    // One counter covers all branches, including empty groups.
    let remaining = 2000;
    const item = (
      depth: number,
      row: unknown,
    ): boolean =>
      depth <= 12 &&
      remaining-- > 0 &&
      shape(
        row,
        ["text", "kind", "items"],
        ["href"],
      ) &&
      label(row.text) &&
      enumOf(constants.linkKinds, row.kind) &&
      optional(row, "href", href) &&
      list(row.items, remaining, (child) =>
        item(depth + 1, child),
      );

    return list(
      value,
      remaining,
      (group) =>
        remaining-- > 0 &&
        shape(group, ["text", "items"]) &&
        label(group.text) &&
        list(group.items, remaining, (row) =>
          item(1, row),
        ),
    );
  };

  const article = (value: Fields): boolean => {
    // The shared budget covers hero and body together before descent.
    let remaining = 20000;
    let textRemaining = 1024 * 1024;
    const nodes = (
      items: unknown,
      depth: number,
      inLink: boolean,
    ): boolean =>
      list(items, remaining, (node) =>
        checkNode(node, depth, inLink),
      );

    const checkNode = (
      node: unknown,
      depth: number,
      inLink: boolean,
    ): boolean => {
      if (
        depth > 32 ||
        remaining-- <= 0 ||
        !record(node)
      )
        return false;
      switch (
        Object.getOwnPropertyDescriptor(
          node,
          "tag",
        )?.value
      ) {
        case "text":
          return (
            shape(node, ["tag", "value"]) &&
            word(textRemaining)(node.value) &&
            (textRemaining -=
              node.value.length) >= 0
          );
        case "br":
        case "hr":
          return shape(node, ["tag"]);
        case "group":
          return (
            shape(
              node,
              ["tag", "element", "children"],
              ["anchor", "token", "tone"],
            ) &&
            enumOf(
              constants.groupElements,
              node.element,
            ) &&
            (!inLink ||
              (node.element !== "details" &&
                node.element !== "summary")) &&
            optional(
              node,
              "anchor",
              (anchor) =>
                enumOf(
                  constants.headings,
                  node.element,
                ) && label(anchor),
            ) &&
            optional(
              node,
              "token",
              (token) =>
                node.element === "span" &&
                enumOf(
                  constants.syntaxKinds,
                  token,
                ),
            ) &&
            optional(
              node,
              "tone",
              (tone) =>
                node.element === "blockquote" &&
                enumOf(constants.tones, tone),
            ) &&
            nodes(
              node.children,
              depth + 1,
              inLink,
            )
          );
        case "link":
          return (
            !inLink &&
            shape(node, [
              "tag",
              "href",
              "children",
            ]) &&
            href(node.href) &&
            nodes(node.children, depth + 1, true)
          );
        case "illustration":
          return (
            !inLink &&
            shape(
              node,
              ["tag", "alt"],
              ["href"],
            ) &&
            label(node.alt) &&
            optional(node, "href", href)
          );
        case "island":
          return (
            !inLink &&
            shape(node, [
              "tag",
              "kind",
              "children",
            ]) &&
            enumOf(
              constants.islands,
              node.kind,
            ) &&
            nodes(node.children, depth + 1, false)
          );
        default:
          return false;
      }
    };

    return (
      nodes(value.body, 1, false) &&
      optional(value, "hero", (hero) =>
        nodes(hero, 1, false),
      )
    );
  };

  const pager = (value: unknown): boolean =>
    shape(value, [], ["prev", "next"]) &&
    optional(value, "prev", link) &&
    optional(value, "next", link);

  const isPage = (
    route: string,
    value: unknown,
  ): value is PanePage =>
    shape(
      value,
      [
        "v",
        "revision",
        "site",
        "route",
        "lang",
        "title",
        "layout",
        "body",
      ],
      ["description", "hero", "pager"],
    ) &&
    value.v === constants.version &&
    revision(value.revision) &&
    value.route === route &&
    urls.directory(route) &&
    href(value.site) &&
    !!urls.manifestBase(value.site, route) &&
    lang(value.lang) &&
    label(value.title) &&
    enumOf(constants.layouts, value.layout) &&
    optional(value, "description", label) &&
    optional(value, "pager", pager) &&
    article(value);

  const isSite = (
    expected: PaneSiteBinding,
    value: unknown,
  ): value is PaneSite =>
    shape(
      value,
      [
        "v",
        "revision",
        "base",
        "lang",
        "title",
        "copyright",
        "nav",
        "sidebar",
        "sidebarStyle",
        "sidebarGroups",
        "contentWidth",
        "languages",
        "social",
        "theme",
      ],
      ["homeLabel", "tagline", "footerLink"],
    ) &&
    value.v === constants.version &&
    value.revision === expected.revision &&
    revision(value.revision) &&
    value.base === expected.base &&
    urls.directory(expected.base) &&
    value.lang === expected.lang &&
    lang(value.lang) &&
    label(value.title) &&
    label(value.copyright) &&
    optional(value, "homeLabel", label) &&
    optional(value, "tagline", label) &&
    optional(value, "footerLink", link) &&
    list(value.nav, 2000, link) &&
    sidebar(value.sidebar) &&
    enumOf(
      constants.sidebarStyles,
      value.sidebarStyle,
    ) &&
    enumOf(
      constants.sidebarGroups,
      value.sidebarGroups,
    ) &&
    enumOf(
      constants.contentWidths,
      value.contentWidth,
    ) &&
    list(value.languages, 2000, language) &&
    list(value.social, 2000, link) &&
    theme(value.theme);

  return {
    page: (
      route: string,
      value: unknown,
    ): PanePage | undefined =>
      isPage(route, value)
        ? structuredClone(value)
        : undefined,
    site: (
      expected: PaneSiteBinding,
      value: unknown,
    ): PaneSite | undefined =>
      isSite(expected, value)
        ? structuredClone(value)
        : undefined,
  };
};

const codec = makePaneCodec(
  paneConstants,
  makePaneUrls(paneConstants),
);

export const asPanePage =
  (route: string) =>
  (
    value: unknown,
  ): Result<PanePage, InvalidError> => {
    const page = codec.page(route, value);
    return page
      ? ok(page)
      : err(
          invalidError({
            message: "Invalid pane page",
          }),
        );
  };

export const asPaneSite =
  (binding: PaneSiteBinding) =>
  (
    value: unknown,
  ): Result<PaneSite, InvalidError> => {
    const site = codec.site(binding, value);
    return site
      ? ok(site)
      : err(
          invalidError({
            message: "Invalid pane site",
          }),
        );
  };
