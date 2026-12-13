import { type SoftStr } from "plgg";
import { columnAttr } from "plggstrap/Navigate/model/marker";
import {
  shareClass,
  leavingAttr,
  carouselPrevClass,
  carouselNextClass,
} from "plggstrap/Meta/model/classHooks";

type CarouselOptions = Readonly<{
  selector: string;
  column: string;
  leaving: string;
  prev: string;
  next: string;
}>;

const dressCarousels = (
  c: CarouselOptions,
): void => {
  type Dressed = Readonly<{
    update: () => void;
    dispose: () => void;
  }>;
  const strips = new Map<HTMLElement, Dressed>();
  const reduced = window.matchMedia(
    "(prefers-reduced-motion:reduce)",
  );
  const dress = (strip: HTMLElement): Dressed => {
    const edge = (): number =>
      strip.getBoundingClientRect().left +
      (parseFloat(
        getComputedStyle(strip).scrollPaddingLeft,
      ) || 0);
    const step = (direction: number): void => {
      const leading = edge();
      const columns = Array.from(
        strip.querySelectorAll<HTMLElement>(
          ":scope > [" +
            c.column +
            "]:not([" +
            c.leaving +
            "])",
        ),
      );
      if (direction < 0) columns.reverse();
      const column = columns.find(
        (item) =>
          (item.getBoundingClientRect().left -
            leading) *
            direction >
          1,
      );
      if (column)
        strip.scrollBy({
          left:
            column.getBoundingClientRect().left -
            leading,
          behavior: reduced.matches
            ? "auto"
            : "smooth",
        });
    };
    const make = (
      cls: string,
      label: string,
      direction: number,
    ): HTMLButtonElement => {
      const button =
        document.createElement("button");
      button.type = "button";
      button.className = cls;
      button.setAttribute("aria-label", label);
      button.hidden = true;
      button.addEventListener("click", () =>
        step(direction),
      );
      strip.parentElement?.appendChild(button);
      return button;
    };
    const lang =
      strip
        .closest("[lang]")
        ?.getAttribute("lang") ??
      document.documentElement.lang;
    const en =
      lang.toLowerCase().split("-")[0] === "en";
    const prev = make(
      c.prev,
      en ? "Previous column" : "前の列へ",
      -1,
    );
    const next = make(
      c.next,
      en ? "Next column" : "次の列へ",
      1,
    );
    const update = (): void => {
      const max =
        strip.scrollWidth - strip.clientWidth;
      prev.hidden = strip.scrollLeft <= 1;
      next.hidden = strip.scrollLeft >= max - 1;
    };
    const resize =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(update);
    resize?.observe(strip);
    strip.addEventListener("scroll", update, {
      passive: true,
    });
    strip.addEventListener(
      "animationend",
      update,
    );
    return {
      update,
      dispose: () => {
        resize?.disconnect();
        strip.removeEventListener(
          "scroll",
          update,
        );
        strip.removeEventListener(
          "animationend",
          update,
        );
        prev.remove();
        next.remove();
      },
    };
  };
  const sync = (): void => {
    for (const [strip, state] of strips) {
      if (
        strip.isConnected &&
        strip.matches(c.selector)
      )
        continue;
      state.dispose();
      strips.delete(strip);
    }
    for (const strip of document.querySelectorAll<HTMLElement>(
      c.selector,
    )) {
      if (
        !strips.has(strip) &&
        strip.parentElement
      )
        strips.set(strip, dress(strip));
    }
    for (const state of strips.values())
      state.update();
  };
  document.addEventListener("plgg:columns", sync);
  window.addEventListener("resize", sync);
  new MutationObserver(sync).observe(
    document.body,
    { childList: true },
  );
  sync();
};

export const carouselInitScript: SoftStr =
  "(" +
  dressCarousels.toString() +
  ")(" +
  JSON.stringify({
    selector: "." + shareClass,
    column: columnAttr,
    leaving: leavingAttr,
    prev: carouselPrevClass,
    next: carouselNextClass,
  }) +
  ");";
