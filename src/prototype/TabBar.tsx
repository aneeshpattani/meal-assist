"use client";

import { AppIcon, type AppIconName } from "./AppIcon";
import type { PrototypeTab } from "./types";

const TABS: { id: PrototypeTab; label: string; icon: AppIconName }[] = [
  { id: "menu", label: "Menu", icon: "menu" },
  { id: "dishes", label: "Dishes", icon: "dishes" },
  { id: "settings", label: "Settings", icon: "settings" },
];

type TabBarProps = {
  tab: PrototypeTab;
  onChange: (tab: PrototypeTab) => void;
  reviewCount: number;
  hidden?: boolean;
  desktop?: boolean;
};

export function TabBar({
  tab,
  onChange,
  reviewCount,
  hidden = false,
  desktop = false,
}: TabBarProps) {
  if (hidden) return null;
  return (
    <nav
      className={`proto-tabbar ${desktop ? "is-desktop" : ""}`}
      aria-label="Main"
    >
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`proto-tab ${tab === item.id ? "is-on" : ""}`}
          aria-current={tab === item.id ? "page" : undefined}
          onClick={() => onChange(item.id)}
        >
          <span className="proto-tab-icon">
            <AppIcon
              name={item.icon}
              size={desktop ? 18 : 22}
              weight={tab === item.id ? "fill" : "regular"}
            />
          </span>
          <span className="proto-tab-label">
            {item.label}
            {item.id === "dishes" && reviewCount > 0 ? (
              <span className="proto-tab-badge">{reviewCount}</span>
            ) : null}
          </span>
        </button>
      ))}
    </nav>
  );
}
