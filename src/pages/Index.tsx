import { useState, useMemo, useCallback } from 'react';
import { FileUpload } from '@/components/FileUpload';
import { FilterPanel } from '@/components/FilterPanel';
import { RouteMap } from '@/components/RouteMap';
import { RouteTable } from '@/components/RouteTable';
import { parseSpreadsheet } from '@/lib/parseFile';
import { groupRoutes, getUniqueValues } from '@/lib/groupRoutes';
import type { RoutePoint } from '@/types/route';
import { toast } from 'sonner';
import { RefreshCw, Download, Search } from 'lucide-react';
import * as XLSX from 'xlsx';

const normalizeCiclo = (value: string) => value.trim().replace(/\s+/g, ' ');

export default function Index() {
  const [points, setPoints] = useState<RoutePoint[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedVendedores, setSelectedVendedores] = useState<Set<string>>(new Set());
  const [selectedDias, setSelectedDias] = useState<Set<string>>(new Set());
  const [selectedCiclos, setSelectedCiclos] = useState<Set<string>>(new Set());
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchCode, setSearchCode] = useState('');
  const [highlightedPoint, setHighlightedPoint] = useState<{ lat: number; lng: number } | null>(null);

  const vendedores = useMemo(() => getUniqueValues(points, 'vendedor'), [points]);
  const dias = useMemo(() => getUniqueValues(points, 'dia'), [points]);
  const ciclos = useMemo(
    () => [...new Set(points.map(p => normalizeCiclo(p.ciclo)).filter(Boolean))].sort(),
    [points]
  );

  const handleFile = useCallback(async (file: File) => {
    setIsLoading(true);
    try {
      const parsed = await parseSpreadsheet(file);
      setPoints(parsed);
      setSelectedVendedores(new Set(getUniqueValues(parsed, 'vendedor')));
      setSelectedDias(new Set(getUniqueValues(parsed, 'dia')));
      setSelectedCiclos(new Set([...new Set(parsed.map(p => p.ciclo).filter(Boolean))]));
      toast.success(`${parsed.length} pontos carregados com sucesso!`);
    } catch (err: any) {
      toast.error(err.message || 'Erro ao processar arquivo');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const filteredPoints = useMemo(
    () => points.filter(p => selectedVendedores.has(p.vendedor) && selectedDias.has(p.dia) && (p.ciclo === '' || selectedCiclos.has(p.ciclo))),
    [points, selectedVendedores, selectedDias, selectedCiclos]
  );

  const groups = useMemo(() => groupRoutes(filteredPoints), [filteredPoints]);

  // Build a map from RoutePoint reference -> global index in `points` array
  const pointIndexMap = useMemo(() => {
    const map = new Map<RoutePoint, number>();
    points.forEach((p, i) => map.set(p, i));
    return map;
  }, [points]);

  const handleUpdatePoint = useCallback((globalIndex: number, updates: Partial<Pick<RoutePoint, 'vendedor' | 'dia' | 'ordem' | 'ciclo'>>) => {
    const normalizedUpdates = updates.ciclo !== undefined
      ? { ...updates, ciclo: normalizeCiclo(updates.ciclo) }
      : updates;

    setPoints(prev => {
      const next = [...prev];
      next[globalIndex] = { ...next[globalIndex], ...normalizedUpdates };
      return next;
    });
    toast.success('Ponto atualizado!');
  }, []);

  const handleBulkUpdate = useCallback((indices: number[], field: 'vendedor' | 'dia' | 'ciclo', value: string) => {
    const nextValue = field === 'ciclo' ? normalizeCiclo(value) : value;

    setPoints(prev => {
      const next = [...prev];
      indices.forEach(i => {
        next[i] = { ...next[i], [field]: nextValue };
      });
      return next;
    });
    const labels: Record<string, string> = { vendedor: 'vendedor', dia: 'dia', ciclo: 'ciclo' };
    toast.success(`${indices.length} ponto(s) com ${labels[field]} alterado para "${nextValue}"!`);
  }, []);

  const handleRefresh = useCallback(() => {
    setRefreshKey(k => k + 1);
    // Re-derive filters from current points
    setSelectedVendedores(new Set(getUniqueValues(points, 'vendedor')));
    setSelectedDias(new Set(getUniqueValues(points, 'dia')));
    setSelectedCiclos(new Set([...new Set(points.map(p => normalizeCiclo(p.ciclo)).filter(Boolean))]));
    toast.success('Mapa e tabela atualizados!');
  }, [points]);

  const handleSearch = useCallback(() => {
  const termo = searchCode.trim();

  if (!termo) return;

  const normalizeText = (value: string | undefined) =>
    (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const termoNormalizado = normalizeText(termo);

  const found = points.find(p => {
    const codigo = normalizeText(p.codigo);
    const endereco = normalizeText(p.endereco);

    return (
      codigo.includes(termoNormalizado) ||
      endereco.includes(termoNormalizado)
    );
  });

  if (found) {
    setHighlightedPoint({ lat: found.lat, lng: found.lng });
    toast.success(`Cliente encontrado: "${found.codigo}"`);
  } else {
    toast.error(`Nenhum ponto encontrado para "${termo}"`);
    setHighlightedPoint(null);
  }
}, [searchCode, points]);

  const handleExport = useCallback(() => {
    if (points.length === 0) return;
    const data = points.map(p => ({
      Vendedor: p.vendedor,
      Código: p.codigo,
      Endereço: p.endereco,
      Dia: p.dia,
      Ordem: p.ordem,
      Ciclo: p.ciclo,
      LAT: p.lat,
      LONG: p.lng,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rotas');
    XLSX.writeFile(wb, 'rotas_editadas.xlsx');
    toast.success('Arquivo exportado!');
  }, [points]);

  const toggleVendedor = useCallback((v: string, c: boolean) => {
    setSelectedVendedores(prev => {
      const next = new Set(prev);
      c ? next.add(v) : next.delete(v);
      return next;
    });
  }, []);

  const toggleDia = useCallback((v: string, c: boolean) => {
    setSelectedDias(prev => {
      const next = new Set(prev);
      c ? next.add(v) : next.delete(v);
      return next;
    });
  }, []);

  const toggleCiclo = useCallback((v: string, c: boolean) => {
    setSelectedCiclos(prev => {
      const next = new Set(prev);
      c ? next.add(v) : next.delete(v);
      return next;
    });
  }, []);

  if (points.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-lg">
          <FileUpload onFileSelect={handleFile} isLoading={isLoading} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background">
      <aside className="w-72 shrink-0 overflow-y-auto border-r border-border">
        <FilterPanel
          vendedores={vendedores}
          dias={dias}
          ciclos={ciclos}
          selectedVendedores={selectedVendedores}
          selectedDias={selectedDias}
          selectedCiclos={selectedCiclos}
          onVendedorChange={toggleVendedor}
          onDiaChange={toggleDia}
          onCicloChange={toggleCiclo}
          onSelectAllVendedores={() => setSelectedVendedores(new Set(vendedores))}
          onDeselectAllVendedores={() => setSelectedVendedores(new Set())}
          onSelectAllDias={() => setSelectedDias(new Set(dias))}
          onDeselectAllDias={() => setSelectedDias(new Set())}
          onSelectAllCiclos={() => setSelectedCiclos(new Set(ciclos))}
          onDeselectAllCiclos={() => setSelectedCiclos(new Set())}
          totalPoints={points.length}
          visiblePoints={filteredPoints.length}
        />
      </aside>
            <main className="flex-1 flex flex-col overflow-hidden relative">
                {/* Container do Mapa */}
                <div className="flex-1 min-h-0 relative">
                <RouteMap
                  key={refreshKey}
                  groups={groups}
                  onUpdatePoint={handleUpdatePoint}
                  pointIndexMap={pointIndexMap}
                  focusPoint={highlightedPoint}
                  onBulkUpdate={handleBulkUpdate}
                  cicloOptions={ciclos}
                />
          <div className="absolute top-3 left-3 z-[1000] flex gap-1.5">
            <input
              type="text"
              value={searchCode}
              onChange={e => setSearchCode(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="Buscar por código/endereço"
              className="rounded-lg bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-md border border-border focus:outline-none focus:ring-1 focus:ring-primary w-40"
            />
            <button
              onClick={handleSearch}
              className="flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground shadow-md hover:bg-primary/90 transition-colors"
              title="Buscar código"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="absolute top-3 right-3 z-[1000] flex gap-2">
            <div className="flex items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-md">
              {filteredPoints.length} {filteredPoints.length === 1 ? 'cliente selecionado' : 'clientes selecionados'}
            </div>
            <button
              onClick={handleRefresh}
              className="flex items-center gap-1.5 rounded-lg bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-md border border-border hover:bg-muted transition-colors"
              title="Atualizar mapa"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Atualizar
            </button>
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-md hover:bg-primary/90 transition-colors"
              title="Exportar planilha"
            >
              <Download className="h-3.5 w-3.5" /> Exportar
            </button>
            <button
              onClick={() => setPoints([])}
              className="rounded-lg bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-md border border-border hover:bg-muted transition-colors"
            >
              Nova Planilha
            </button>
          </div>
        </div>
        <div className="shrink-0 overflow-auto">
          <RouteTable groups={groups} searchCode={searchCode} />
        </div>
      </main>
    </div>
  );
}
