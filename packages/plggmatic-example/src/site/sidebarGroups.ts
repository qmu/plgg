import { shellMinAttr } from "plggmatic";

export const compactGroupsCss = `
.plggmatic-compact-groups { display: none }
@media (min-width: 1024px) {
  [${shellMinAttr}] .plggmatic-compact-groups {
    display: grid; justify-content: center; align-content: start; gap: .3rem;
    flex: 1; min-height: 0; padding: .4rem 0; overflow: auto; scrollbar-width: none;
  }
}
.plggmatic-compact-groups button {
  display: grid; place-items: center; width: 2.3rem; height: 2.3rem;
  border: 1px solid var(--pm-primary-border); border-radius: .25rem;
  background: var(--pm-surface); color: var(--pm-text);
  font: inherit; font-size: .875rem; cursor: pointer;
}
.plggmatic-compact-groups button:is(:hover, [aria-expanded="true"]) {
  background: color-mix(in srgb, var(--pm-text) 9%, var(--pm-surface));
}
.plggmatic-group-popover {
  position: fixed; inset: auto; margin: 0; width: min(15rem, calc(100vw - 3.5rem));
  max-height: min(22rem, calc(100dvh - 1rem)); overflow: auto; padding: .2rem;
  border: 1px solid var(--pm-primary-border); border-radius: .3rem;
  background: var(--pm-surface); color: var(--pm-text);
  box-shadow: 0 .2rem .6rem color-mix(in srgb, var(--pm-text) 11%, transparent);
}
.plggmatic-group-popover strong, .plggmatic-group-popover a {
  display: block; padding: .25rem .4rem; line-height: 1.4;
}
.plggmatic-group-popover strong { font-size: .75rem; color: var(--pm-muted) }
.plggmatic-group-popover a { color: inherit; border-radius: .2rem; font-size: .8125rem }
.plggmatic-group-popover a:is(:hover, :focus-visible, [aria-current]) {
  background: color-mix(in srgb, var(--pm-text) 8%, var(--pm-surface));
}
.plggmatic-group-popover a[aria-current] { font-weight: 400 }
`;

export const mountCompactGroups = (
  sidebar: HTMLElement,
  controls: HTMLElement,
  navigationLabel: string,
): (() => void) => {
  const rail = document.createElement("nav");
  rail.className = "plggmatic-compact-groups";
  rail.setAttribute("aria-label", navigationLabel);
  controls.before(rail);

  const popup = document.createElement("div");
  popup.className = "plggmatic-group-popover";
  popup.id = "plggmatic-group-popover";
  popup.setAttribute("popover", "manual");
  sidebar.append(popup);

  let active: HTMLButtonElement | undefined;
  let timeout: number | undefined;
  const close = (restoreFocus = false) => {
    window.clearTimeout(timeout);
    if (!active) return;
    popup.hidePopover();
    active.setAttribute("aria-expanded", "false");
    if (restoreFocus) active.focus({ preventScroll: true });
    active = undefined;
  };
  const closeSoon = () => {
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => {
      if (!popup.matches(":hover, :focus-within") && !active?.matches(":hover")) close();
    }, 220);
  };

  for (const group of sidebar.querySelectorAll<HTMLDetailsElement>(".pm-nav-group")) {
    const title = group.querySelector("summary")?.textContent?.trim();
    if (!title) continue;

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = Array.from(title)[0] ?? title;
    button.setAttribute("aria-label", title);
    button.setAttribute("aria-controls", popup.id);
    button.setAttribute("aria-expanded", "false");
    rail.append(button);

    const show = (focus: boolean) => {
      window.clearTimeout(timeout);
      if (active !== button) {
        close();
        active = button;
        popup.setAttribute("aria-label", title);
        const heading = document.createElement("strong");
        heading.textContent = title;
        const links = Array.from(group.querySelectorAll<HTMLAnchorElement>("a[href]"), (source) => {
          const link = document.createElement("a");
          link.href = source.href;
          link.textContent = source.textContent?.trim() ?? "";
          if (source.getAttribute("aria-current") === "page") {
            link.setAttribute("aria-current", "page");
          }
          return link;
        });
        popup.replaceChildren(heading, ...links);
        popup.scrollTop = 0;
        popup.showPopover();
        const frame = button.getBoundingClientRect();
        const inset = 8;
        popup.style.left = `${sidebar.getBoundingClientRect().right + 3}px`;
        popup.style.top = `${Math.max(inset, Math.min(frame.top, window.innerHeight - popup.offsetHeight - inset))}px`;
        button.setAttribute("aria-expanded", "true");
      }
      if (focus) popup.querySelector("a")?.focus();
    };

    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => show(false), 90);
    });
    button.addEventListener("pointerleave", closeSoon);
    button.addEventListener("click", () => show(true));
    button.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        show(true);
      }
    });
  }

  popup.addEventListener("pointerenter", () => window.clearTimeout(timeout));
  popup.addEventListener("pointerleave", closeSoon);
  popup.addEventListener("focusout", closeSoon);
  popup.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) close();
  });
  rail.addEventListener("scroll", () => close(), { passive: true });
  window.addEventListener("resize", () => close());
  document.addEventListener("pointerdown", (event) => {
    const target = event.target;
    if (target instanceof Node && !popup.contains(target) && !rail.contains(target)) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && active) {
      const restoreFocus = popup.contains(document.activeElement);
      close(restoreFocus);
    }
  });
  return close;
};
