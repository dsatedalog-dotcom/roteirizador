import { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import L from 'leaflet';
import type { RouteGroup, RoutePoint } from '@/types/route';
import 'leaflet/dist/leaflet.css';
import { Lasso } from 'lucide-react';
import { getVendorBaseColor } from '@/lib/colors';

interface RouteMapProps {
  groups: RouteGroup[];
  onUpdatePoint?: (pointIndex: number, updates: Partial<Pick<RoutePoint, 'vendedor' | 'dia' | 'ordem' | 'ciclo'>>) => void;
  pointIndexMap?: Map<RoutePoint, number>;
  focusPoint?: { lat: number; lng: number } | null;
  onBulkUpdate?: (indices: number[], field: 'vendedor' | 'dia' | 'ciclo', value: string) => void;
  cicloOptions?: string[];
}

const DEFAULT_CENTER: [number, number] = [-15.78, -47.93];
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function createMarkerIcon(order: number, color: string) {
  return L.divIcon({
    className: 'route-marker',
    html: `<div class="route-marker__inner" style="--route-color: ${color};">${escapeHtml(String(order))}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function tooltipContent(point: RoutePoint) {
  return `
    <div class="route-map-tooltip">
      <strong>${escapeHtml(point.vendedor)}</strong><br />
      Dia: ${escapeHtml(point.dia)}<br />
      Ordem: ${escapeHtml(String(point.ordem))}<br />
      Código: ${escapeHtml(point.codigo || '-')}
    </div>
  `;
}

function popupContent(point: RoutePoint, globalIndex: number, cicloOptions: string[]) {
  const availableCiclos = point.ciclo && !cicloOptions.includes(point.ciclo)
    ? [point.ciclo, ...cicloOptions]
    : cicloOptions;

  return `
    <div class="route-map-popup" style="min-width: 220px;">
      <strong>${escapeHtml(point.endereco || 'Endereço não informado')}</strong>
      <hr />
      <div id="popup-view-${globalIndex}">
        <p>Vendedor: ${escapeHtml(point.vendedor)}</p>
        <p>Dia: ${escapeHtml(point.dia)} | Ordem: ${escapeHtml(String(point.ordem))}</p>
        <p>Código: ${escapeHtml(point.codigo || '-')} | Ciclo: ${escapeHtml(point.ciclo || '-')}</p>
        <p class="route-map-popup__coords">${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}</p>
        <button id="popup-edit-btn-${globalIndex}" style="margin-top:8px;display:flex;align-items:center;gap:4px;background:hsl(var(--primary));color:hsl(var(--primary-foreground));border:none;padding:4px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:500;">
          ✏️ Editar
        </button>
      </div>
      <div id="popup-form-${globalIndex}" style="display:none;">
        <label style="display:block;margin-bottom:4px;font-size:11px;font-weight:600;">Vendedor</label>
        <input id="popup-vendedor-${globalIndex}" value="${escapeHtml(point.vendedor)}" style="width:100%;padding:4px 6px;border:1px solid hsl(var(--border));border-radius:4px;font-size:12px;margin-bottom:6px;background:hsl(var(--background));color:hsl(var(--foreground));" />
        <label style="display:block;margin-bottom:4px;font-size:11px;font-weight:600;">Dia</label>
        <select id="popup-dia-${globalIndex}" style="width:100%;padding:4px 6px;border:1px solid hsl(var(--border));border-radius:4px;font-size:12px;margin-bottom:6px;background:hsl(var(--background));color:hsl(var(--foreground));">
          ${['1','2','3','4','5'].map(d => `<option value="${d}" ${point.dia === d ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
        <label style="display:block;margin-bottom:4px;font-size:11px;font-weight:600;">Ordem</label>
        <input id="popup-ordem-${globalIndex}" type="number" value="${point.ordem}" style="width:100%;padding:4px 6px;border:1px solid hsl(var(--border));border-radius:4px;font-size:12px;margin-bottom:6px;background:hsl(var(--background));color:hsl(var(--foreground));" />
        <label style="display:block;margin-bottom:4px;font-size:11px;font-weight:600;">Ciclo</label>
        <select id="popup-ciclo-${globalIndex}" style="width:100%;padding:4px 6px;border:1px solid hsl(var(--border));border-radius:4px;font-size:12px;margin-bottom:8px;background:hsl(var(--background));color:hsl(var(--foreground));">
          <option value="" ${point.ciclo ? '' : 'selected'}>Selecione...</option>
          ${availableCiclos.map(c => `<option value="${c}" ${point.ciclo === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
        <div style="display:flex;gap:6px;">
          <button id="popup-save-btn-${globalIndex}" style="flex:1;background:hsl(var(--primary));color:hsl(var(--primary-foreground));border:none;padding:4px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:500;">✔ Salvar</button>
          <button id="popup-cancel-btn-${globalIndex}" style="flex:1;background:hsl(var(--muted));color:hsl(var(--muted-foreground));border:none;padding:4px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:500;">✖ Cancelar</button>
        </div>
      </div>
    </div>
  `;
}

// Ray-casting point-in-polygon
function isPointInPolygon(lat: number, lng: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], yi = polygon[i][1];
    const xj = polygon[j][0], yj = polygon[j][1];
    const intersect = ((yi > lng) !== (yj > lng)) && (lat < (xj - xi) * (lng - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

export function RouteMap({ groups, onUpdatePoint, pointIndexMap, focusPoint, onBulkUpdate, cicloOptions = [] }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<string, { marker: L.Marker; color: string; order: number }>>(new Map());
  const onUpdatePointRef = useRef(onUpdatePoint);
  onUpdatePointRef.current = onUpdatePoint;

  const pointIndexMapRef = useRef(pointIndexMap);
  pointIndexMapRef.current = pointIndexMap;

  const onBulkUpdateRef = useRef(onBulkUpdate);
  onBulkUpdateRef.current = onBulkUpdate;

  const [lassoActive, setLassoActive] = useState(false);
  const [lassoDialog, setLassoDialog] = useState<{ indices: number[]; count: number } | null>(null);
  const [bulkField, setBulkField] = useState<'vendedor' | 'dia' | 'ciclo'>('vendedor');
  const [bulkValue, setBulkValue] = useState('');
  const [legendOpen, setLegendOpen] = useState(true);

  const vendorColors = useMemo(() => {
    const seen = new Map<string, string>();
    for (const g of groups) {
      if (!seen.has(g.vendedor)) {
        seen.set(g.vendedor, getVendorBaseColor(g.vendedor));
      }
    }
    return Array.from(seen.entries());
  }, [groups]);

  const lassoActiveRef = useRef(false);
  const drawingRef = useRef(false);
  const polylineRef = useRef<L.Polyline | null>(null);
  const latlngsRef = useRef<[number, number][]>([]);
  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  // Sync lassoActive to ref
  useEffect(() => {
    lassoActiveRef.current = lassoActive;
    const map = mapRef.current;
    if (!map) return;
    const container = map.getContainer();
    if (lassoActive) {
      map.dragging.disable();
      container.style.cursor = 'crosshair';
    } else {
      map.dragging.enable();
      container.style.cursor = '';
    }
  }, [lassoActive]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      preferCanvas: true,
      zoomControl: true,
    }).setView(DEFAULT_CENTER, 4);

    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION }).addTo(map);
    const layers = L.layerGroup().addTo(map);

    mapRef.current = map;
    layersRef.current = layers;
    requestAnimationFrame(() => map.invalidateSize());

    // Lasso drawing handlers
    const onMouseDown = (e: L.LeafletMouseEvent) => {
      if (!lassoActiveRef.current) return;
      drawingRef.current = true;
      latlngsRef.current = [[e.latlng.lat, e.latlng.lng]];
      polylineRef.current = L.polyline(latlngsRef.current, {
        color: 'hsl(210, 100%, 45%)',
        weight: 3,
        dashArray: '6,4',
        fill: false,
      }).addTo(map);
    };

    const onMouseMove = (e: L.LeafletMouseEvent) => {
      if (!drawingRef.current || !polylineRef.current) return;
      latlngsRef.current.push([e.latlng.lat, e.latlng.lng]);
      polylineRef.current.setLatLngs(latlngsRef.current);
    };

    const onMouseUp = () => {
      if (!drawingRef.current) return;
      drawingRef.current = false;

      // Close the polygon visually
      const polygon = latlngsRef.current;
      if (polygon.length < 10) {
        // Too few points, cancel
        if (polylineRef.current) {
          map.removeLayer(polylineRef.current);
          polylineRef.current = null;
        }
        return;
      }

      // Find all points inside the polygon
      const selectedIndices: number[] = [];
      const pim = pointIndexMapRef.current;
      groupsRef.current.forEach(group => {
        group.points.forEach(point => {
          if (isPointInPolygon(point.lat, point.lng, polygon)) {
            const idx = pim?.get(point);
            if (idx !== undefined) {
              selectedIndices.push(idx);
            }
          }
        });
      });

      // Remove the drawn line
      if (polylineRef.current) {
        map.removeLayer(polylineRef.current);
        polylineRef.current = null;
      }

      if (selectedIndices.length > 0) {
        // Trigger dialog
        const event = new CustomEvent('lasso-select', { detail: { indices: selectedIndices, count: selectedIndices.length } });
        window.dispatchEvent(event);
      }
    };

    map.on('mousedown', onMouseDown);
    map.on('mousemove', onMouseMove);
    map.on('mouseup', onMouseUp);

    return () => {
      map.off('mousedown', onMouseDown);
      map.off('mousemove', onMouseMove);
      map.off('mouseup', onMouseUp);
      layers.clearLayers();
      map.remove();
      layersRef.current = null;
      mapRef.current = null;
    };
  }, []);

  // Listen for lasso-select custom events
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setLassoDialog({ indices: detail.indices, count: detail.count });
      setBulkField('vendedor');
      setBulkValue('');
      setLassoActive(false);
    };
    window.addEventListener('lasso-select', handler);
    return () => window.removeEventListener('lasso-select', handler);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;

    layers.clearLayers();
    markersRef.current.clear();
    const bounds: [number, number][] = [];

    groups.forEach((group) => {
      const positions = group.points.map((point) => {
        const position: [number, number] = [point.lat, point.lng];
        bounds.push(position);
        return position;
      });

      if (positions.length > 1) {
        L.polyline(positions, { color: group.color, weight: 3, opacity: 0.82 }).addTo(layers);
      }

      group.points.forEach((point, index) => {
        const sequentialOrder = index + 1;
        const globalIndex = pointIndexMapRef.current?.get(point) ?? 0;

        const marker = L.marker(positions[index], {
          icon: createMarkerIcon(sequentialOrder, group.color),
          keyboard: false,
        })
          .bindTooltip(tooltipContent(point), {
            direction: 'top',
            offset: [0, -18],
            className: 'route-map-leaflet-tooltip',
          })
          .bindPopup(popupContent(point, globalIndex, cicloOptions), { maxWidth: 280 })
          .addTo(layers);

        const markerKey = `${point.lat},${point.lng}`;
        markersRef.current.set(markerKey, { marker, color: group.color, order: sequentialOrder });
        marker.on('popupopen', () => {
          setTimeout(() => {
            const editBtn = document.getElementById(`popup-edit-btn-${globalIndex}`);
            const saveBtn = document.getElementById(`popup-save-btn-${globalIndex}`);
            const cancelBtn = document.getElementById(`popup-cancel-btn-${globalIndex}`);
            const viewDiv = document.getElementById(`popup-view-${globalIndex}`);
            const formDiv = document.getElementById(`popup-form-${globalIndex}`);

            editBtn?.addEventListener('click', () => {
              if (viewDiv) viewDiv.style.display = 'none';
              if (formDiv) formDiv.style.display = 'block';
            });

            cancelBtn?.addEventListener('click', () => {
              if (viewDiv) viewDiv.style.display = 'block';
              if (formDiv) formDiv.style.display = 'none';
            });

            saveBtn?.addEventListener('click', () => {
              const vendedorInput = document.getElementById(`popup-vendedor-${globalIndex}`) as HTMLInputElement;
              const diaInput = document.getElementById(`popup-dia-${globalIndex}`) as HTMLInputElement;
              const ordemInput = document.getElementById(`popup-ordem-${globalIndex}`) as HTMLInputElement;
              const cicloInput = document.getElementById(`popup-ciclo-${globalIndex}`) as HTMLInputElement;

              if (vendedorInput && diaInput && ordemInput && cicloInput && onUpdatePointRef.current) {
                onUpdatePointRef.current(globalIndex, {
                  vendedor: vendedorInput.value,
                  dia: diaInput.value,
                  ordem: parseInt(ordemInput.value, 10) || point.ordem,
                  ciclo: cicloInput.value,
                });
              }
              marker.closePopup();
            });
          }, 50);
        });
      });
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    } else {
      map.setView(DEFAULT_CENTER, 4);
    }

    requestAnimationFrame(() => map.invalidateSize());
  }, [groups]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusPoint) return;
    map.setView([focusPoint.lat, focusPoint.lng], 17, { animate: true });

    const markerKey = `${focusPoint.lat},${focusPoint.lng}`;
    const entry = markersRef.current.get(markerKey);
    if (entry) {
      entry.marker.setIcon(createMarkerIcon(entry.order, '#000000'));
      const timeout = setTimeout(() => {
        entry.marker.setIcon(createMarkerIcon(entry.order, entry.color));
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [focusPoint]);

  const handleConfirmLasso = useCallback(() => {
    if (!lassoDialog || !bulkValue.trim()) return;
    onBulkUpdateRef.current?.(lassoDialog.indices, bulkField, bulkValue.trim());
    setLassoDialog(null);
    setBulkValue('');
  }, [lassoDialog, bulkValue, bulkField]);

  const fieldLabels: Record<typeof bulkField, string> = { vendedor: 'Vendedor', dia: 'Dia', ciclo: 'Ciclo' };
  const diaOptions = ['1', '2', '3', '4', '5'];
  const availableBulkCiclos = cicloOptions;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="route-map-canvas h-full w-full" aria-label="Mapa de rotas" />

      {/* Lasso toggle button */}
      <button
        onClick={() => setLassoActive(prev => !prev)}
        className={`absolute bottom-20 left-3 z-[1000] flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium shadow-md transition-colors ${
          lassoActive
            ? 'bg-primary text-primary-foreground'
            : 'bg-card text-foreground border border-border hover:bg-muted'
        }`}
        title={lassoActive ? 'Desativar seleção por laço' : 'Selecionar pontos por laço'}
      >
        <Lasso className="h-4 w-4" />
        {lassoActive ? 'Laço ativo' : 'Laço'}
      </button>

      {/* Vendor color legend */}
      <div className="absolute bottom-20 right-3 z-[1000]">
        <button
          onClick={() => setLegendOpen(prev => !prev)}
          className="mb-1 ml-auto block rounded-lg bg-card px-2.5 py-1.5 text-xs font-medium text-foreground shadow-md border border-border hover:bg-muted transition-colors"
        >
          {legendOpen ? 'Ocultar legenda' : 'Legenda'}
        </button>
        {legendOpen && vendorColors.length > 0 && (
          <div className="rounded-lg bg-card shadow-md border border-border p-2.5 max-h-52 overflow-y-auto w-44">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Vendedores</p>
            <div className="flex flex-col gap-1">
              {vendorColors.map(([vendedor, color]) => (
                <div key={vendedor} className="flex items-center gap-2">
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-sm shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-xs text-foreground truncate">{vendedor}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Lasso bulk-edit dialog */}
      {lassoDialog && (
        <div className="absolute inset-0 z-[2000] flex items-center justify-center bg-foreground/30">
          <div className="bg-card rounded-xl shadow-xl border border-border p-5 w-80">
            <h3 className="text-sm font-semibold text-foreground mb-1">Editar pontos selecionados</h3>
            <p className="text-xs text-muted-foreground mb-3">
              {lassoDialog.count} ponto{lassoDialog.count > 1 ? 's' : ''} selecionado{lassoDialog.count > 1 ? 's' : ''}.
            </p>

            <label className="block text-[11px] font-semibold text-foreground mb-1">Campo a alterar</label>
            <select
              value={bulkField}
              onChange={e => { setBulkField(e.target.value as 'vendedor' | 'dia' | 'ciclo'); setBulkValue(''); }}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary mb-3"
            >
              <option value="vendedor">Vendedor</option>
              <option value="dia">Dia</option>
              <option value="ciclo">Ciclo</option>
            </select>

            <label className="block text-[11px] font-semibold text-foreground mb-1">Novo valor de {fieldLabels[bulkField]}</label>
            {bulkField === 'vendedor' ? (
              <input
                type="text"
                value={bulkValue}
                onChange={e => setBulkValue(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleConfirmLasso()}
                placeholder="Nome do novo vendedor"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary mb-3"
                autoFocus
              />
            ) : (
              <select
                value={bulkValue}
                onChange={e => setBulkValue(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary mb-3"
                autoFocus
              >
                <option value="">Selecione...</option>
                {(bulkField === 'dia' ? diaOptions : availableBulkCiclos).map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            )}

            <div className="flex gap-2">
              <button
                onClick={handleConfirmLasso}
                disabled={!bulkValue.trim()}
                className="flex-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                Confirmar
              </button>
              <button
                onClick={() => { setLassoDialog(null); setBulkValue(''); }}
                className="flex-1 rounded-lg bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted/80 transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
