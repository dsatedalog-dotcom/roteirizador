// Each vendor gets a unique base hue (0-360). Days shift lightness/saturation.
const VENDOR_HUES = [
  120,  // green
  0,    // red
  210,  // blue
  45,   // yellow/gold
  270,  // purple
  330,  // pink
  180,  // cyan
  30,   // orange
  160,  // teal
  300,  // magenta
  75,   // lime
  240,  // indigo
  15,   // vermillion
  195,  // sky blue
  350,  // rose
];

const DAY_VARIANTS: Record<string, { satShift: number; lightShift: number }> = {
  '1': { satShift: 0, lightShift: 0 },
  '2': { satShift: -10, lightShift: 8 },
  '3': { satShift: -5, lightShift: -8 },
  '4': { satShift: 5, lightShift: 15 },
  '5': { satShift: -15, lightShift: -15 },
};

// Cache vendor -> index mapping
const vendorIndexMap = new Map<string, number>();
let nextVendorIndex = 0;

export function resetVendorColors() {
  vendorIndexMap.clear();
  nextVendorIndex = 0;
}

export function getVendorHueIndex(vendedor: string): number {
  if (!vendorIndexMap.has(vendedor)) {
    vendorIndexMap.set(vendedor, nextVendorIndex++);
  }
  return vendorIndexMap.get(vendedor)!;
}

export function getRouteColorForGroup(vendedor: string, dia: string): string {
  const idx = getVendorHueIndex(vendedor);
  const hue = VENDOR_HUES[idx % VENDOR_HUES.length];
  const baseSat = 65;
  const baseLight = 40;

  const variant = DAY_VARIANTS[dia] || { satShift: 0, lightShift: 0 };
  const sat = Math.max(30, Math.min(90, baseSat + variant.satShift));
  const light = Math.max(20, Math.min(60, baseLight + variant.lightShift));

  return `hsl(${hue}, ${sat}%, ${light}%)`;
}

export function getVendorBaseColor(vendedor: string): string {
  const idx = getVendorHueIndex(vendedor);
  const hue = VENDOR_HUES[idx % VENDOR_HUES.length];
  return `hsl(${hue}, 65%, 40%)`;
}

// Legacy fallback
export function getRouteColor(index: number): string {
  const hue = VENDOR_HUES[index % VENDOR_HUES.length];
  return `hsl(${hue}, 65%, 40%)`;
}
