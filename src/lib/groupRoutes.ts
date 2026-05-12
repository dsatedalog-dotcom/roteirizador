import type { RoutePoint, RouteGroup } from '@/types/route';
import { getRouteColorForGroup, resetVendorColors } from './colors';

export function groupRoutes(points: RoutePoint[]): RouteGroup[] {
  resetVendorColors();

  const map = new Map<string, RoutePoint[]>();

  for (const p of points) {
    const key = `${p.vendedor}||${p.dia}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(p);
  }

  const groups: RouteGroup[] = [];

  for (const [, pts] of map) {
    const sorted = [...pts].sort((a, b) => a.ordem - b.ordem);
    groups.push({
      vendedor: sorted[0].vendedor,
      dia: sorted[0].dia,
      points: sorted,
      color: getRouteColorForGroup(sorted[0].vendedor, sorted[0].dia),
    });
  }

  return groups;
}

export function getUniqueValues(points: RoutePoint[], field: 'vendedor' | 'dia'): string[] {
  return [...new Set(points.map(p => p[field]))].sort();
}
