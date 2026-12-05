import { check, test, toBe } from "plgg-test";
import {
  type Store,
  libraryKey,
  readLibrary,
  writeLibrary,
  added,
  removed,
  renamed,
  withSource,
  currentDrawing,
} from "plgg-ir-diagram/flowLibrary";

const memory = (start: string | null): Store => {
  const kept = new Map<string, string>(
    start === null ? [] : [[libraryKey, start]],
  );
  return {
    get: (key) => kept.get(key) ?? null,
    set: (key, value) => {
      kept.set(key, value);
    },
  };
};

const same = (got: unknown, want: unknown) =>
  check(
    JSON.stringify(got),
    toBe(JSON.stringify(want)),
  );

test("an empty or damaged store reads as the sample", () =>
  same(
    [
      readLibrary(
        memory(null),
        "node A",
        "Sample",
      ).drawings[0]?.source,
      readLibrary(
        memory("{oops"),
        "node A",
        "Sample",
      ).drawings.length,
    ],
    ["node A", 1],
  ));

test("a written library reads back with its edits", () => {
  const store = memory(null);
  const start = readLibrary(
    store,
    "node A",
    "Sample",
  );
  const next = withSource(
    "d2",
    "node C",
  )(added("node B", "Second")(start));
  writeLibrary(
    store,
    renamed("d1", "First")(next),
  );
  const back = readLibrary(store, "x", "y");
  return same(
    [
      back.current,
      currentDrawing(back).source,
      back.drawings[0]?.name,
    ],
    ["d2", "node C", "First"],
  );
});

test("the last drawing is never removed", () => {
  const one = readLibrary(
    memory(null),
    "node A",
    "S",
  );
  const left = removed("d2")(
    added("node B", "B")(one),
  );
  return same(
    [
      removed("d1")(one).drawings.length,
      left.drawings.length,
      left.current,
    ],
    [1, 1, "d1"],
  );
});
