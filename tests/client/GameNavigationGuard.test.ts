import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installGameNavigationGuard } from "../../src/client/GameNavigationGuard";
import { MultiTabDetector } from "../../src/client/MultiTabDetector";

describe("game navigation protection", () => {
  let inGame: boolean;
  let cleanup: () => void;
  let leaveGame: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    inGame = true;
    leaveGame = vi.fn();
    cleanup = installGameNavigationGuard(() => inGame, leaveGame);
  });

  afterEach(() => {
    cleanup();
    document.body.replaceChildren();
    localStorage.clear();
  });

  it.each([{}, { ctrlKey: true }, { shiftKey: true }])(
    "ignores F5 while an input is focused, including modifiers %j",
    (modifiers) => {
      const input = document.createElement("input");
      document.body.append(input);
      input.focus();
      const key = new KeyboardEvent("keydown", {
        key: "F5",
        code: "F5",
        bubbles: true,
        cancelable: true,
        ...modifiers,
      });
      const gameKeyHandler = vi.fn();
      input.addEventListener("keydown", gameKeyHandler);

      input.dispatchEvent(key);

      expect(key.defaultPrevented).toBe(true);
      expect(gameKeyHandler).not.toHaveBeenCalled();
      expect(leaveGame).not.toHaveBeenCalled();
    },
  );

  it("requests confirmation without stopping the game when refresh is canceled", () => {
    const attempt = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(attempt);
    expect(attempt.defaultPrevented).toBe(true);
    expect(leaveGame).not.toHaveBeenCalled();

    // Canceling has no follow-up pagehide; a later refresh remains protected.
    const retry = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(retry);
    expect(retry.defaultPrevented).toBe(true);
    expect(leaveGame).not.toHaveBeenCalled();

    window.dispatchEvent(new Event("pagehide"));
    expect(leaveGame).toHaveBeenCalledOnce();
  });

  it("allows refresh again after returning to the menu", () => {
    inGame = false;
    const key = new KeyboardEvent("keydown", {
      key: "F5",
      cancelable: true,
    });
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(key);
    window.dispatchEvent(unload);
    expect(key.defaultPrevented).toBe(false);
    expect(unload.defaultPrevented).toBe(false);
  });

  it("leaves other keys alone", () => {
    const key = new KeyboardEvent("keydown", {
      key: "r",
      code: "KeyR",
      cancelable: true,
    });
    window.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(false);
  });

  it("keeps the active-tab lock until the page actually exits", () => {
    const detector = new MultiTabDetector();
    try {
      detector.startMonitoring(vi.fn());
      const lock = localStorage.getItem("multi-tab-lock");
      expect(lock).not.toBeNull();

      window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
      expect(localStorage.getItem("multi-tab-lock")).toBe(lock);

      window.dispatchEvent(new Event("pagehide"));
      expect(localStorage.getItem("multi-tab-lock")).toBeNull();
    } finally {
      detector.stopMonitoring();
    }
  });
});
