// Turns colour names like "midnight blue" into swatch colours. Plain lookup — no AI.

const NAMED: Record<string, string> = {
  ivory: "#f6f0e1",
  cream: "#f3e9d2",
  "off white": "#f4efe6",
  white: "#ffffff",
  beige: "#e3d3b8",
  sand: "#d9c4a0",
  champagne: "#efdcb5",
  gold: "#c9a24a",
  "antique gold": "#b08a3e",
  mustard: "#d6a330",
  yellow: "#f0cf4a",
  "lemon yellow": "#f3e27a",
  "turmeric yellow": "#e7b52c",
  saffron: "#f08a24",
  orange: "#ea7a2b",
  peach: "#f4c3a3",
  coral: "#ef8a73",
  pink: "#efb2c2",
  "pastel pink": "#f6d1da",
  "rose gold": "#d9a59a",
  rani: "#c5246f",
  magenta: "#b3236b",
  red: "#c0352f",
  "bright red": "#e0281f",
  maroon: "#7a2236",
  wine: "#6d2234",
  burgundy: "#6b1f2e",
  rust: "#a8502b",
  brown: "#7a5236",
  tan: "#b88a5a",
  copper: "#b36b3e",
  olive: "#6b7240",
  "olive green": "#6b7240",
  sage: "#a7b89a",
  mint: "#bfe3cf",
  "pastel green": "#c6e2c2",
  "mint green": "#bfe3cf",
  green: "#3f7d4e",
  "bottle green": "#1f5137",
  emerald: "#1f7a5a",
  teal: "#2a7a7a",
  turquoise: "#3bb3b0",
  "powder blue": "#bcd4e6",
  "sky blue": "#9cc8ea",
  blue: "#2f5d9e",
  "royal blue": "#2b4ea2",
  navy: "#1f2d4f",
  "navy blue": "#1f2d4f",
  "midnight blue": "#1c2541",
  lavender: "#c9b9e0",
  lilac: "#c8a8d6",
  purple: "#5d3a82",
  grey: "#9a9a9a",
  gray: "#9a9a9a",
  silver: "#c7c9cc",
  charcoal: "#3a3a3d",
  black: "#1b1b1b",
};

export function swatch(name: string): string {
  const key = name.trim().toLowerCase();
  if (NAMED[key]) return NAMED[key];
  if (/^#[0-9a-f]{3,8}$/i.test(key)) return key;
  // Match by last word, e.g. "deep maroon" → maroon
  const words = key.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const tail = words.slice(i).join(" ");
    if (NAMED[tail]) return NAMED[tail];
  }
  // Stable pastel fallback from the name
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 35% 75%)`;
}
