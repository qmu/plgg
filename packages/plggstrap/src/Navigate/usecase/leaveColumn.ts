/** Shared by both inline readers. A fixed page has an
 * auto basis, which cannot interpolate to zero. Freeze
 * its rendered width before the sheet starts the exit. */
export const leaveColumn = (
  node: HTMLElement,
  leaving: string,
  done = () => node.remove(),
): void => {
  if (
    !node.getAnimations ||
    window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches
  ) {
    done();
    return;
  }
  // A page may already be animating. Wait only for
  // finite animations started by the leaving marker.
  const running = new Set(node.getAnimations());
  node.style.flex =
    "0 0 " +
    node.getBoundingClientRect().width +
    "px";
  node.inert = true;
  node.setAttribute(leaving, "");
  const exits = node
    .getAnimations()
    .filter(
      (animation) =>
        !running.has(animation) &&
        animation.effect?.getComputedTiming()
          .endTime !== Infinity,
    );
  if (!exits.length) done();
  else
    void Promise.all(
      exits.map(
        (animation) => animation.finished,
      ),
    ).then(done, done);
};
