import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@/prototype/vaul-drawer.css";
import "@/prototype/prototype.css";

export const metadata: Metadata = {
  title: "Meal Assist prototype",
  description:
    "Standalone real-phone prototype for notebook-style multi-dish meal entry. No sign-in.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-visual",
};

export default function PrototypeLayout({ children }: { children: ReactNode }) {
  return children;
}
