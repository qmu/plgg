import {
  cluster,
  heading,
  dataTable,
  descList,
  textLink,
} from "plggstrap";
import {
  text,
  type Html,
} from "plggpress/framework";
import { assetHref } from "plggpress/Href/usecase/href";
import {
  pageLinks,
  type PageLinks,
} from "plggpress/CheckLinks/model/CheckLinks";
import { type Collection } from "plggpress/vendors/node/dataFile";
import { type Plan } from "plggpress/Data/schema";

export type DataPage = Readonly<{
  record?: Plan;
  title: string;
  body: Html<never>;
  links: PageLinks;
  markdown: string;
  api: string;
}>;
const label = (plan: Plan) =>
  plan.provider + " " + plan.name;
const escapeCell = (s: string) =>
  s
    .replace(/[\\|`*_<>[\]]/g, "\\$&")
    .replace(/[\r\n]+/g, " ");
export const dataPages = (
  data: Collection,
  base: string,
) => {
  const pages = new Map<string, DataPage>();
  const root = "/data/" + data.config.name;
  const title = data.contract.title;
  const url = assetHref(base);
  const columns = [
    "provider",
    "name",
    "monthlyPriceMinor",
    "currency",
    "billingUnit",
    "seats",
    "asOf",
  ];
  const page = (
    path: string,
    title: string,
    content: Html<never>,
    targets: string[],
    markdown: string,
    record?: Plan,
  ) => {
    const api = "/api" + path;
    const downloads = [
      api + ".json",
      api + ".md",
      "/api/openapi.json",
    ];
    pages.set(path, {
      ...(record ? { record } : {}),
      title,
      api,
      links: pageLinks(
        path + "/",
        [],
        [...targets, ...downloads].map(url),
      ),
      body: cluster([
        heading(1, title),
        content,
        cluster(
          downloads.map((path, i) =>
            textLink({
              label:
                ["JSON", "Markdown", "OpenAPI"][
                  i
                ] ?? path,
              to: url(path),
              external: true,
            }),
          ),
        ),
      ]),
      markdown:
        "# " +
        escapeCell(title) +
        "\n\n" +
        markdown +
        "\n\n[JSON](" +
        url(api + ".json") +
        ")\n",
    });
  };
  const pathOf = (item: Plan) =>
    root + "/" + item.id;
  page(
    root,
    title,
    dataTable<never>({
      caption: title,
      columns: columns.map((label) => ({
        label,
        numeric:
          data.contract.rules.get(label)?.type ===
          "integer",
      })),
      rows: data.items.map((item) =>
        columns.map((k) =>
          k === "name"
            ? textLink({
                label: item.name,
                to: url(pathOf(item) + "/"),
                external: false,
              })
            : text(String(item[k])),
        ),
      ),
    }),
    data.items.map((i) => pathOf(i) + "/"),
    [
      "As of " +
        data.asOf +
        " · " +
        data.items.length +
        " records",
      "Revision `" + data.revision + "`",
      "",
      "| " + columns.join(" | ") + " |",
      "| " +
        columns.map(() => "---").join(" | ") +
        " |",
      ...data.items.map(
        (item) =>
          "| " +
          columns
            .map((k) =>
              k === "name"
                ? "[" +
                  escapeCell(item.name) +
                  "](" +
                  url(
                    "/api" + pathOf(item) + ".md",
                  ) +
                  ")"
                : escapeCell(String(item[k])),
            )
            .join(" | ") +
          " |",
      ),
    ].join("\n"),
  );
  for (const item of data.items) {
    const fields = Object.entries(item);
    page(
      pathOf(item),
      label(item),
      descList<never>([
        {
          term: "Collection",
          value: [
            textLink({
              label: title,
              to: url(root + "/"),
              external: false,
            }),
          ],
        },
        ...fields.map(([term, v]) => ({
          term,
          value: [
            term === "sourceUrl"
              ? textLink({
                  label: String(v),
                  to: String(v),
                  external: true,
                })
              : text(String(v)),
          ],
        })),
      ]),
      [root + "/"],
      fields
        .map(
          ([k, v]) =>
            "- **" +
            escapeCell(k) +
            "**: " +
            escapeCell(String(v)),
        )
        .join("\n"),
      item,
    );
  }
  return pages;
};
