/**
 * THE EDITOR'S LIBRARY: the diagrams a visitor keeps in
 * the browser. Each has a name and its DSL source; one is
 * open. The library lives in one storage entry as JSON,
 * and reading it never throws — a missing, blocked or
 * damaged entry reads as a library holding the sample.
 */
export type Drawing = Readonly<{
  id: string;
  name: string;
  source: string;
}>;
export type Library = Readonly<{
  drawings: readonly Drawing[];
  current: string;
}>;

export const libraryKey = "plgg-flow/editor";

/** Where the library is kept: localStorage in a browser. */
export type Store = Readonly<{
  get: (key: string) => string | null;
  set: (key: string, value: string) => void;
}>;

const isDrawing = (
  value: unknown,
): value is Drawing =>
  typeof value === "object" &&
  value !== null &&
  "id" in value &&
  typeof value.id === "string" &&
  "name" in value &&
  typeof value.name === "string" &&
  "source" in value &&
  typeof value.source === "string";

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** A library holding one drawing: the sample. */
export const freshLibrary = (
  sample: string,
  name: string,
): Library => ({
  drawings: [{ id: "d1", name, source: sample }],
  current: "d1",
});

/** What is in the store, or the sample when nothing usable is. */
export const readLibrary = (
  store: Store,
  sample: string,
  name: string,
): Library => {
  const text = (() => {
    try {
      return store.get(libraryKey);
    } catch {
      return null;
    }
  })();
  const value =
    text === null ? null : parsed(text);
  const drawings =
    typeof value === "object" &&
    value !== null &&
    "drawings" in value &&
    Array.isArray(value.drawings)
      ? value.drawings.filter(isDrawing)
      : [];
  const current =
    typeof value === "object" &&
    value !== null &&
    "current" in value &&
    typeof value.current === "string"
      ? value.current
      : "";
  return drawings.length === 0
    ? freshLibrary(sample, name)
    : {
        drawings,
        current: drawings.some(
          (d) => d.id === current,
        )
          ? current
          : drawings[0]!.id,
      };
};

/** Keep the library; a store that refuses is ignored. */
export const writeLibrary = (
  store: Store,
  library: Library,
): void => {
  try {
    store.set(
      libraryKey,
      JSON.stringify(library),
    );
  } catch {
    // private mode or a full store: the page still works
  }
};

/** The open drawing. */
export const currentDrawing = (
  library: Library,
): Drawing =>
  library.drawings.find(
    (d) => d.id === library.current,
  ) ?? library.drawings[0]!;

const changed =
  (id: string, fn: (d: Drawing) => Drawing) =>
  (library: Library): Library => ({
    ...library,
    drawings: library.drawings.map((d) =>
      d.id === id ? fn(d) : d,
    ),
  });

export const withSource = (
  id: string,
  source: string,
) => changed(id, (d) => ({ ...d, source }));

export const renamed = (
  id: string,
  name: string,
) => changed(id, (d) => ({ ...d, name }));

export const opened =
  (id: string) =>
  (library: Library): Library =>
    library.drawings.some((d) => d.id === id)
      ? { ...library, current: id }
      : library;

/** A new drawing, opened, with the next free id. */
export const added =
  (source: string, name: string) =>
  (library: Library): Library => {
    const id = `d${
      library.drawings.reduce(
        (most, d) =>
          Math.max(
            most,
            Number(d.id.slice(1)) || 0,
          ),
        0,
      ) + 1
    }`;
    return {
      drawings: [
        ...library.drawings,
        { id, name, source },
      ],
      current: id,
    };
  };

/** Without one drawing; the last one is never removed. */
export const removed =
  (id: string) =>
  (library: Library): Library => {
    const rest = library.drawings.filter(
      (d) => d.id !== id,
    );
    return rest.length === 0
      ? library
      : {
          drawings: rest,
          current:
            library.current === id
              ? rest[0]!.id
              : library.current,
        };
  };
