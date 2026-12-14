import {
  box,
  err,
  ok,
  type Box,
  type Result,
} from "plgg";

export type Violation = Readonly<{
  file: string;
  pointer: string;
  reason: string;
}>;
export type DataViolations = Box<
  "DataViolations",
  readonly Violation[]
>;
export const violations = (
  issues: readonly Violation[],
): DataViolations =>
  box("DataViolations")(issues);
export type Report = (
  pointer: string,
  reason: string,
) => void;
export type Fields = Readonly<
  Record<string, unknown>
>;
export const object = (x: unknown): x is Fields =>
  typeof x === "object" &&
  x !== null &&
  !Array.isArray(x);
export const slug = (x: unknown): x is string =>
  typeof x === "string" &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x) &&
  x.length <= 100;
export const pointer = (key: string) =>
  "/" +
  key.replace(/~/g, "~0").replace(/\//g, "~1");
const date = (v: string) =>
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const keys = (
  value: Fields,
  allowed: string[],
  path: string,
  report: Report,
) => {
  for (const key of Object.keys(value))
    if (!allowed.includes(key))
      report(
        path + pointer(key),
        "unsupported keyword " + key,
      );
};
type Scalar = string | number;
type Rule = Readonly<{
  type: "integer" | "string";
  minimum?: number;
  enum?: readonly Scalar[];
  format?: "date" | "uri";
}>;
export type Plan = Readonly<
  Record<string, Scalar>
> &
  Readonly<{
    id: string;
    asOf: string;
    provider: string;
    name: string;
    sourceUrl: string;
    monthlyPriceMinor: number;
    currency: string;
    billingUnit: "flat" | "per-seat";
    seats: number;
  }>;
const mandatory = [
  "id",
  "provider",
  "name",
  "currency",
  "billingUnit",
  "monthlyPriceMinor",
  "seats",
  "asOf",
  "sourceUrl",
];
const integer = (x: unknown): x is number =>
  typeof x === "number" &&
  Number.isSafeInteger(x);
const validRule = (
  field: Fields,
  path: string,
  report: Report,
): field is Rule => {
  const invalid = (keyword: string) => {
    report(
      path + "/" + keyword,
      "invalid " +
        keyword +
        " for scalar property",
    );
    return false;
  };
  const numeric = field.type === "integer";
  if (!numeric && field.type !== "string")
    return invalid("type");
  if (
    "minimum" in field &&
    (!numeric || !integer(field.minimum))
  )
    return invalid("minimum");
  if (
    "format" in field &&
    (numeric ||
      (field.format !== "date" &&
        field.format !== "uri"))
  )
    return invalid("format");
  const values = field.enum;
  if (
    "enum" in field &&
    (!Array.isArray(values) ||
      !values.length ||
      new Set(values).size !== values.length ||
      !values.every((v: unknown) =>
        numeric
          ? integer(v)
          : typeof v === "string",
      ))
  )
    return invalid("enum");
  return true;
};
export type Contract = Readonly<{
  info: Fields;
  schema: Fields;
  title: string;
  rules: ReadonlyMap<string, Rule>;
  required: readonly string[];
}>;
export const compile = (
  doc: Fields,
  name: string,
  file: string,
): Result<Contract, DataViolations> => {
  const issues: Violation[] = [];
  const report: Report = (pointer, reason) =>
    issues.push({ file, pointer, reason });
  keys(
    doc,
    [
      "openapi",
      "info",
      "components",
      "paths",
      "jsonSchemaDialect",
    ],
    "",
    report,
  );
  if (
    typeof doc.openapi !== "string" ||
    !/^3\.1\.\d+$/.test(doc.openapi)
  )
    report("/openapi", "expected OpenAPI 3.1.x");
  if (
    "jsonSchemaDialect" in doc &&
    doc.jsonSchemaDialect !==
      "https://spec.openapis.org/oas/3.1/dialect/base"
  )
    report(
      "/jsonSchemaDialect",
      "unsupported dialect",
    );
  if (
    "paths" in doc &&
    (!object(doc.paths) ||
      Object.keys(doc.paths).length)
  )
    report("/paths", "paths are generated");
  const info = object(doc.info) ? doc.info : {};
  keys(
    info,
    ["title", "description", "version"],
    "/info",
    report,
  );
  for (const k of [
    "title",
    "version",
    "description",
  ])
    if (
      (k !== "description" || k in info) &&
      typeof info[k] !== "string"
    )
      report("/info/" + k, "expected string");
  const components = object(doc.components)
    ? doc.components
    : {};
  keys(
    components,
    ["schemas"],
    "/components",
    report,
  );
  const schemas = object(components.schemas)
    ? components.schemas
    : {};
  keys(
    schemas,
    [name],
    "/components/schemas",
    report,
  );
  const path = "/components/schemas/" + name;
  const schema = schemas[name];
  if (!object(schema))
    return err(
      violations([
        ...issues,
        {
          file,
          pointer: path,
          reason: "missing record schema",
        },
      ]),
    );
  keys(
    schema,
    [
      "title",
      "description",
      "type",
      "properties",
      "required",
      "additionalProperties",
    ],
    path,
    report,
  );
  if (schema.type !== "object")
    report(path + "/type", "expected object");
  if (schema.additionalProperties !== false)
    report(
      path + "/additionalProperties",
      "must explicitly be false",
    );
  const properties = object(schema.properties)
    ? schema.properties
    : {};
  const required: string[] = [];
  if (Array.isArray(schema.required))
    for (const key of schema.required) {
      if (
        typeof key !== "string" ||
        !Object.prototype.hasOwnProperty.call(
          properties,
          key,
        ) ||
        required.includes(key)
      )
        report(
          path + "/required",
          "invalid required key " +
            JSON.stringify(key),
        );
      else required.push(key);
    }
  for (const key of mandatory)
    if (!required.includes(key))
      report(
        path + "/required",
        "must require " + key,
      );
  const rules = new Map<string, Rule>();
  for (const [key, field] of Object.entries(
    properties,
  )) {
    const p = path + "/properties" + pointer(key);
    if (!object(field)) {
      report(p, "expected property schema");
      continue;
    }
    keys(
      field,
      [
        "type",
        "title",
        "description",
        "minimum",
        "enum",
        "format",
      ],
      p,
      report,
    );
    for (const k of ["title", "description"])
      if (
        k in field &&
        typeof field[k] !== "string"
      )
        report(p + "/" + k, "expected string");
    if (!validRule(field, p, report)) continue;
    if (
      mandatory.includes(key) &&
      field.type !==
        (["monthlyPriceMinor", "seats"].includes(
          key,
        )
          ? "integer"
          : "string")
    )
      report(
        p + "/type",
        "wrong pricing field type",
      );
    if (
      key === "sourceUrl" &&
      field.format === "date"
    )
      report(
        p + "/format",
        "sourceUrl cannot use date",
      );
    if (key === "asOf" && field.format !== "date")
      report(p + "/format", "expected date");
    rules.set(key, field);
  }
  for (const k of ["title", "description"])
    if (
      k in schema &&
      typeof schema[k] !== "string"
    )
      report(path + "/" + k, "expected string");
  return issues.length
    ? err(violations(issues))
    : ok({
        info,
        schema,
        title:
          typeof schema.title === "string"
            ? schema.title
            : name,
        rules,
        required,
      });
};
const http = (value: string) =>
  !/[\\\s]/.test(value) &&
  /^https?:\/\/[^\s]+$/i.test(value) &&
  URL.canParse(value);
export const validate = (
  value: Fields,
  contract: Contract,
  report: Report,
): value is Plan => {
  let valid = true;
  const fail: Report = (p, r) => {
    valid = false;
    report(p, r);
  };
  for (const key of contract.required)
    if (
      !Object.prototype.hasOwnProperty.call(
        value,
        key,
      )
    )
      fail(
        pointer(key),
        "missing required property",
      );
  for (const [key, v] of Object.entries(value)) {
    const p = pointer(key);
    const rule = contract.rules.get(key);
    const got = ", got " + JSON.stringify(v);
    if (!rule) {
      fail(p, "unexpected property " + key);
      continue;
    }
    if (
      rule.type === "integer"
        ? !integer(v)
        : typeof v !== "string"
    ) {
      fail(p, "expected " + rule.type + got);
      continue;
    }
    if (
      typeof v === "string" ||
      typeof v === "number"
    ) {
      if (rule.enum && !rule.enum.includes(v))
        fail(
          p,
          "expected one of " +
            JSON.stringify(rule.enum) +
            got,
        );
      if (typeof v === "number") {
        const min =
          key === "seats"
            ? 1
            : key === "monthlyPriceMinor"
              ? 0
              : -Infinity;
        const bound = Math.max(
          min,
          rule.minimum ?? -Infinity,
        );
        if (v < bound)
          fail(
            p,
            "expected integer >= " + bound + got,
          );
      } else {
        if (rule.format === "date" && !date(v))
          fail(p, "invalid calendar date " + v);
        if (
          rule.format === "uri" &&
          (!URL.canParse(v) || /[\s\\]/.test(v))
        )
          fail(p, "invalid URI" + got);
        if (key === "sourceUrl" && !http(v))
          fail(
            p,
            "expected HTTP(S) source URL" + got,
          );
        if (key === "id" && !slug(v))
          fail(
            p,
            "expected lowercase slug" + got,
          );
        if (
          key === "currency" &&
          !/^[A-Z]{3}$/.test(v)
        )
          fail(
            p,
            "expected three-letter currency" +
              got,
          );
        if (
          key === "billingUnit" &&
          v !== "flat" &&
          v !== "per-seat"
        )
          fail(
            p,
            "expected flat or per-seat" + got,
          );
        if (
          (key === "provider" ||
            key === "name") &&
          !v.trim()
        )
          fail(p, "expected nonempty string");
      }
    }
  }
  if (
    value.billingUnit === "flat" &&
    value.seats !== 1
  )
    fail(
      "/seats",
      "flat plans require seats = 1",
    );
  return valid;
};
