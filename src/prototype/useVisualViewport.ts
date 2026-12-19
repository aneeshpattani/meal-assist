"use client";

import { useEffect, useState } from "react";

/** Vaul's threshold: ignore URL-bar jitter below 60px of height delta. */
export const KEYBOARD_HEIGHT_THRESHOLD = 60;
export const TRAY_HEIGHT = 48;

export type ViewportMetrics = {
  offsetTop: number;
  height: number;
  innerHeight: number;
  keyboardInset: number;
  keyboardOpen: boolean;
  visibleAboveKeyboard: number;
};

const INITIAL: ViewportMetrics = {
  offsetTop: 0,
  height: 0,
  innerHeight: 0,
  keyboardInset: 0,
  keyboardOpen: false,
  visibleAboveKeyboard: 0,
};

export function useVisualViewport(): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>(INITIAL);

  useEffect(() => {
    const read = () => {
      const vv = window.visualViewport;
      const innerHeight = window.innerHeight;
      if (!vv) {
        setMetrics({
          offsetTop: 0,
          height: innerHeight,
          innerHeight,
          keyboardInset: 0,
          keyboardOpen: false,
          visibleAboveKeyboard: innerHeight,
        });
        return;
      }
      const delta = innerHeight - vv.height;
      const keyboardOpen = delta > KEYBOARD_HEIGHT_THRESHOLD;
      const keyboardInset = keyboardOpen
        ? Math.max(0, innerHeight - (vv.offsetTop + vv.height))
        : 0;
      setMetrics({
        offsetTop: vv.offsetTop,
        height: vv.height,
        innerHeight,
        keyboardInset,
        keyboardOpen,
        visibleAboveKeyboard: vv.height,
      });
    };

    read();
    const vv = window.visualViewport;
    window.addEventListener("resize", read);
    vv?.addEventListener("resize", read);
    vv?.addEventListener("scroll", read);
    return () => {
      window.removeEventListener("resize", read);
      vv?.removeEventListener("resize", read);
      vv?.removeEventListener("scroll", read);
    };
  }, []);

  return metrics;
}

export function scrollMealIntoView(row: HTMLElement | null, trayOccupied: number) {
  if (!row || typeof window === "undefined") return;
  const vv = window.visualViewport;
  const header = 56 + (Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(
      "env(safe-area-inset-top)"
    )
  ) || 0);
  const viewTop = (vv?.offsetTop ?? 0) + header + 8;
  const viewBottom =
    (vv?.offsetTop ?? 0) + (vv?.height ?? window.innerHeight) - trayOccupied - 12;
  const rect = row.getBoundingClientRect();
  if (rect.top < viewTop || rect.bottom > viewBottom) {
    row.scrollIntoView({ block: "center", behavior: "instant" });
  }
}
