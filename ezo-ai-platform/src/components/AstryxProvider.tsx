"use client";

import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug } from "../astryx-themes";

export default function AstryxProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Theme theme={themes[defaultThemeSlug]}>{children}</Theme>;
}
