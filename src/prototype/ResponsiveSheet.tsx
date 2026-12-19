"use client";

import { Drawer } from "vaul";
import { useEffect, type ReactNode } from "react";
import { useIsDesktop } from "./useMediaQuery";
import { AppIcon } from "./AppIcon";

type ResponsiveSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  nested?: boolean;
  compact?: boolean;
};

export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  nested = false,
  compact = false,
}: ResponsiveSheetProps) {
  const desktop = useIsDesktop();

  useEffect(() => {
    if (!desktop || !open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desktop, open, onOpenChange]);

  const titleId = `${title.replace(/\s+/g, "-").toLowerCase()}-title`;
  const descId = description
    ? `${title.replace(/\s+/g, "-").toLowerCase()}-desc`
    : undefined;

  if (desktop) {
    if (!open) return null;
    return (
      <div className="proto-dialog-root">
        <button
          type="button"
          className="proto-dialog-overlay"
          aria-label="Close"
          onClick={() => onOpenChange(false)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descId}
          className={`proto-dialog ${compact ? "is-compact" : ""}`}
        >
          <div className="proto-sheet-header">
            <div>
              <h2 id={titleId} className="proto-sheet-title">
                {title}
              </h2>
              {description ? (
                <p id={descId} className="proto-sheet-desc">
                  {description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              className="proto-icon-btn"
              aria-label="Close"
              onClick={() => onOpenChange(false)}
            >
              <AppIcon name="close" size={18} />
            </button>
          </div>
          <div className="proto-sheet-body">{children}</div>
        </div>
      </div>
    );
  }

  const Root = nested ? Drawer.NestedRoot : Drawer.Root;
  return (
    <Root
      open={open}
      onOpenChange={onOpenChange}
      shouldScaleBackground={!nested}
      repositionInputs={false}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="proto-drawer-overlay" />
        <Drawer.Content
          className={`proto-drawer-content ${compact ? "is-compact" : ""}`}
          aria-describedby={descId}
        >
          <div className="proto-drawer-handle" aria-hidden />
          <div className="proto-sheet-header">
            <div>
              <Drawer.Title className="proto-sheet-title">{title}</Drawer.Title>
              {description ? (
                <Drawer.Description className="proto-sheet-desc">
                  {description}
                </Drawer.Description>
              ) : (
                <Drawer.Description className="proto-sr-only">
                  {title}
                </Drawer.Description>
              )}
            </div>
            <Drawer.Close className="proto-icon-btn" aria-label="Close">
              <AppIcon name="close" size={18} />
            </Drawer.Close>
          </div>
          <div className="proto-sheet-body">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Root>
  );
}
