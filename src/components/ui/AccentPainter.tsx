"use client";

import { useEffect } from "react";

type Props = {
  color: string | null | undefined;
};

// Zet --clr-accent, --clr-accent-hover en --clr-accent-fg op de
// documentwortel op basis van de medewerker-kleur. Foreground wordt
// automatisch donker of licht gekozen a.d.h.v. WCAG-luminance.
export function AccentPainter({ color }: Props) {
  useEffect(() => {
    if (!color) return;
    const root = document.documentElement;
    const fg = isLight(color) ? "#231917" : "#fdf6f2";
    const hover = `color-mix(in srgb, ${color} 85%, black)`;
    root.style.setProperty("--clr-accent", color);
    root.style.setProperty("--clr-accent-hover", hover);
    root.style.setProperty("--clr-accent-fg", fg);
    return () => {
      root.style.removeProperty("--clr-accent");
      root.style.removeProperty("--clr-accent-hover");
      root.style.removeProperty("--clr-accent-fg");
    };
  }, [color]);
  return null;
}

function isLight(hex: string): boolean {
  const h = hex.replace("#", "").trim();
  if (h.length !== 6) return false;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const toLin = (c: number) => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  const L = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  return L > 0.5;
}
