import { useMemo } from 'react';
import { themeCss, type AccentName } from './tokens.js';

/**
 * Injects the shared token stylesheet for a themed subtree. Render it once
 * inside the app root; every component under `.skeleton-theme` then reads
 * the CSS custom properties. Per-app theming is the accent only.
 */
export function SkeletonThemeStyles({ accent = 'cascade' }: { accent?: AccentName }): JSX.Element {
  const css = useMemo(() => themeCss(accent), [accent]);
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}

/**
 * Class name + data attribute for the themed root element.
 */
export function themeRootProps(accent: AccentName = 'cascade'): {
  className: string;
  'data-accent': AccentName;
} {
  return { className: 'skeleton-theme', 'data-accent': accent };
}
