"use client";

import type { Icon } from "@phosphor-icons/react";
import {
  ArrowCounterClockwise,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CaretDown,
  CaretLeft,
  CaretRight,
  Check,
  CalendarBlank,
  CookingPot,
  DotsThree,
  ForkKnife,
  Gear,
  House,
  LinkSimple,
  MagnifyingGlass,
  NotePencil,
  PencilSimple,
  Plus,
  Scissors,
  Trash,
  WarningCircle,
  X,
} from "@phosphor-icons/react";

const ICONS = {
  "caret-left": CaretLeft,
  "caret-right": CaretRight,
  "caret-down": CaretDown,
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  "arrow-up": ArrowUp,
  "arrow-down": ArrowDown,
  dishes: CookingPot,
  meals: ForkKnife,
  menu: CalendarBlank,
  settings: Gear,
  household: House,
  more: DotsThree,
  plus: Plus,
  check: Check,
  close: X,
  search: MagnifyingGlass,
  undo: ArrowCounterClockwise,
  warning: WarningCircle,
  split: Scissors,
  link: LinkSimple,
  edit: PencilSimple,
  note: NotePencil,
  trash: Trash,
} satisfies Record<string, Icon>;

export type AppIconName = keyof typeof ICONS;

type AppIconProps = {
  name: AppIconName;
  size?: number;
  weight?: "regular" | "fill" | "bold";
  className?: string;
  decorative?: boolean;
  label?: string;
};

export function AppIcon({
  name,
  size = 20,
  weight = "regular",
  className,
  decorative = true,
  label,
}: AppIconProps) {
  const Glyph = ICONS[name];
  return (
    <Glyph
      size={size}
      weight={weight}
      className={className}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : label ?? name}
      role={decorative ? undefined : "img"}
    />
  );
}
