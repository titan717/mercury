import { Aperture, FileText, Megaphone, Plug, Search, SlidersHorizontal } from "lucide-react";
import type { BrandKey } from "../../lib/ai/catalog";
import { BRAND_PATHS } from "../../lib/ai/brandPaths";

/** Hand-drawn glyphs for brands Simple Icons doesn't ship (24×24). */
const OWN: Partial<Record<BrandKey, { hex: string; path: string }>> = {
  glm: { hex: "#3859ff", path: "M4 4h16v3.2L9.4 17H20v3H4v-3.2L14.6 7H4z" },
  grok: { hex: "#ffffff", path: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2.6a7.4 7.4 0 0 1 5.6 12.2L7.2 6.4A7.4 7.4 0 0 1 12 4.6zM6.4 7.2l10.4 10.4A7.4 7.4 0 0 1 6.4 7.2z" },
  // Link by Stripe: a chevron in the green disc (the tile draws the disc).
  stripe: { hex: "#052e1a", path: "M8.6 5.2h4.3l5.6 6.8-5.6 6.8H8.6l5.6-6.8z" },
  outlook: { hex: "#0a64d8", path: "M3 6.5 13 4v16L3 17.5zM8 9.2c-1.7 0-2.8 1.3-2.8 2.9S6.3 15 8 15s2.8-1.3 2.8-2.9S9.7 9.2 8 9.2zm0 1.5c.8 0 1.2.6 1.2 1.4s-.4 1.4-1.2 1.4-1.2-.6-1.2-1.4.4-1.4 1.2-1.4zM14 7h7v10h-7z" },
};

/** Brand marks with dark colours read as white on the dark AI surfaces. */
const MONO_DARK = new Set(["github", "notion", "kimi", "ollama", "copilot", "anthropic", "vercel"]);

export function BrandIcon({ name, size = 22, mono = false, title }: { name: BrandKey; size?: number; mono?: boolean; title?: string }) {
  const lucide = { openai: Aperture, plug: Plug, doc: FileText, search: Search, sliders: SlidersHorizontal, megaphone: Megaphone } as const;
  if (name in lucide) {
    const L = lucide[name as keyof typeof lucide];
    return <L size={size} strokeWidth={1.8} aria-hidden={!title} aria-label={title} />;
  }
  const own = OWN[name];
  const si = BRAND_PATHS[name];
  const path = own?.path ?? si?.path;
  if (!path) return <Plug size={size} aria-hidden />;
  const hex = own?.hex ?? si?.hex ?? "#ffffff";
  const fill = mono || MONO_DARK.has(name) ? "currentColor" : hex;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} role={title ? "img" : undefined} aria-hidden={!title} aria-label={title}>
      <path d={path} />
    </svg>
  );
}
