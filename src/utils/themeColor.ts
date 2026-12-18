const DEFAULT_ACCENT = '#2563EB';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function normalizeHex(input?: string): string {
  if (!input) return DEFAULT_ACCENT;
  const trimmed = input.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return DEFAULT_ACCENT;
}

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex({r, g, b}: Rgb): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixRgb(a: Rgb, b: Rgb, weightB: number): Rgb {
  const w = Math.max(0, Math.min(1, weightB));
  return {
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  };
}

function getRelativeLuminance({r, g, b}: Rgb): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

const WHITE: Rgb = {r: 255, g: 255, b: 255};
const BLACK: Rgb = {r: 15, g: 23, b: 42}; // slate-900 deep anchor preserves clean hue

export function applyProfileAccentTheme(accentColor?: string): void {
  if (typeof document === 'undefined') return;

  const baseHex = normalizeHex(accentColor);
  const baseRgb = hexToRgb(baseHex);
  const lum = getRelativeLuminance(baseRgb);

  // Ensure dark shade (700) stays readable as text on soft-tinted (50) light backgrounds
  // even if the user chooses a very bright custom color like yellow or lime.
  const shade700Weight = lum > 0.45 ? 0.48 : lum > 0.28 ? 0.28 : 0.16;
  const shade800Weight = lum > 0.45 ? 0.62 : 0.34;
  // Ensure light shade (400) stays bright enough on dark backgrounds even for slate/navy accents.
  const shade400Weight = lum < 0.08 ? 0.56 : 0.38;
  const shade300Weight = lum < 0.08 ? 0.68 : 0.54;

  const palette: Record<string, string> = {
    '--color-blue-50': rgbToHex(mixRgb(baseRgb, WHITE, 0.92)),
    '--color-blue-100': rgbToHex(mixRgb(baseRgb, WHITE, 0.84)),
    '--color-blue-200': rgbToHex(mixRgb(baseRgb, WHITE, 0.72)),
    '--color-blue-300': rgbToHex(mixRgb(baseRgb, WHITE, shade300Weight)),
    '--color-blue-400': rgbToHex(mixRgb(baseRgb, WHITE, shade400Weight)),
    '--color-blue-500': rgbToHex(mixRgb(baseRgb, WHITE, 0.14)),
    '--color-blue-600': baseHex,
    '--color-blue-700': rgbToHex(mixRgb(baseRgb, BLACK, shade700Weight)),
    '--color-blue-800': rgbToHex(mixRgb(baseRgb, BLACK, shade800Weight)),
    '--color-blue-900': rgbToHex(mixRgb(baseRgb, BLACK, 0.58)),
    '--color-blue-950': rgbToHex(mixRgb(baseRgb, BLACK, 0.76)),
    '--profile-accent-contrast': lum > 0.45 ? '#0F172A' : '#FFFFFF',
  };

  const rootStyle = document.documentElement.style;
  for (const [token, value] of Object.entries(palette)) {
    rootStyle.setProperty(token, value);
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', baseHex);
  }
}
