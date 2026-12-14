import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { paneComposition } from "plggstrap/Navigate/usecase/paneComposition";

const a = "https://a.example";
const b = "https://b.example";
const c = "https://c.example";
const state = paneComposition(a, "/en/", [b, c]);

test("pane composition validates complete targets and repairs a legacy interleaved order", () => {
  const url = new URL(a + "/en/one/");
  url.searchParams.set("q", "head~c~f~t");
  url.searchParams.set(
    "c",
    [
      state.entryOf(b + "/one/", "foreign~,:"),
      state.entryOf("/en/two"),
      state.entryOf(c + "/three/"),
      state.entryOf("https://unlisted.example/"),
      state.entryOf(b + "/four/"),
    ].join(","),
  );
  const wanted = state.decode(url);
  return all([
    check(wanted.head?.span, toBe("head,:~")),
    check(
      wanted.rest
        .map((entry) => entry.origin + entry.path)
        .join(" "),
      toBe(
        [
          a + "/en/two/",
          b + "/one/",
          c + "/three/",
          b + "/four/",
        ].join(" "),
      ),
    ),
    check(
      wanted.rest[1]?.span,
      toBe("foreign~,:"),
    ),
    check(wanted.repair, toBe(true)),
    check(
      state.hostMarker("/one", "")?.path,
      toBe("/en/one/"),
    ),
    check(
      state.hostMarker("/en/one", "")?.path,
      toBe("/en/one/"),
    ),
  ]);
});

test("closing a head rehomes later pages of the destination origin and carries its own passage", () => {
  const promote = state.target(
    b + "/one/",
    "new q:~,",
  );
  const later = [
    state.target(c + "/three/"),
    state.target(b + "/four/", "B:4"),
  ];
  if (!promote || later.some((entry) => !entry))
    return check(false, toBe(true));
  const newUrl = new URL(
    state.handoff(
      promote,
      later.flatMap((entry) =>
        entry ? [entry] : [],
      ),
    ),
  );
  const newHost = paneComposition(b, "/", [a, c]);
  const read = newHost.decode(newUrl);
  return all([
    check(read.head?.href, toBe(b + "/one/")),
    check(read.head?.span, toBe("new q:~,")),
    check(
      read.rest
        .map((entry) =>
          state.encodeEntry(b, entry),
        )
        .join(" "),
      toBe(
        "/four/:B~f4 https~f//c.example/three/",
      ),
    ),
  ]);
});
