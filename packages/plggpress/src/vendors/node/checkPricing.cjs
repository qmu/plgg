// Optional independent OpenAPI response check. Run against a built
// fixture with an existing Ajv 8 installation on NODE_PATH.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const Ajv = require("ajv/dist/2020");
const read = (path) =>
  readFileSync(
    join(
      process.argv[2],
      decodeURIComponent(path),
    ),
    "utf8",
  );
const { paths, components } = JSON.parse(
  read("/api/openapi.json"),
);
const validator = new Ajv({
  strict: false,
  validateFormats: false,
});
for (const [path, operation] of Object.entries(
  paths,
)) {
  const [type, media] = Object.entries(
    operation.get.responses[200].content,
  )[0];
  const bytes = read(path);
  const value =
    type === "application/json"
      ? JSON.parse(bytes)
      : bytes;
  const validate = validator.compile({
    components,
    ...media.schema,
  });
  if (!validate(value))
    throw Error(
      path +
        " " +
        validator.errorsText(validate.errors),
    );
}
console.log(
  Object.keys(paths).length +
    " responses validated",
);
