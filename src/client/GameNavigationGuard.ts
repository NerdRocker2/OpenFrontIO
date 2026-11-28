/** Keep an accidental refresh from discarding a game or lobby. */
export function installGameNavigationGuard(
  shouldProtect: () => boolean,
  onPageHide: () => void,
): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "F5" && shouldProtect()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!shouldProtect()) return;
    // Toolbar refresh and browser shortcuts that cannot be intercepted use
    // the browser's own confirmation. Never tear down the game here: the
    // player can cancel and continue playing.
    event.preventDefault();
    event.returnValue = "true";
  };

  // Capture also covers focused inputs and open in-game dialogs.
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("beforeunload", onBeforeUnload);
  window.addEventListener("pagehide", onPageHide);
  return () => {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("beforeunload", onBeforeUnload);
    window.removeEventListener("pagehide", onPageHide);
  };
}
