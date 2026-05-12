import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CheckSquare, Square } from 'lucide-react';

interface FilterSectionProps {
  title: string;
  options: string[];
  selected: Set<string>;
  onChange: (value: string, checked: boolean) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
}

function FilterSection({ title, options, selected, onChange, onSelectAll, onDeselectAll }: FilterSectionProps) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/60">{title}</h3>
      <div className="flex gap-1">
        <Button variant="ghost" size="sm" onClick={onSelectAll} className="h-7 px-2 text-xs text-sidebar-foreground hover:bg-sidebar-accent">
          <CheckSquare className="mr-1 h-3 w-3" /> Todos
        </Button>
        <Button variant="ghost" size="sm" onClick={onDeselectAll} className="h-7 px-2 text-xs text-sidebar-foreground hover:bg-sidebar-accent">
          <Square className="mr-1 h-3 w-3" /> Nenhum
        </Button>
      </div>
      <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
        {options.map((opt) => (
          <label key={opt} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent">
            <Checkbox
              checked={selected.has(opt)}
              onCheckedChange={(checked) => onChange(opt, !!checked)}
              className="border-sidebar-foreground/30 data-[state=checked]:bg-sidebar-primary data-[state=checked]:border-sidebar-primary"
            />
            <span className="truncate">{opt}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

interface FilterPanelProps {
  vendedores: string[];
  dias: string[];
  ciclos: string[];
  selectedVendedores: Set<string>;
  selectedDias: Set<string>;
  selectedCiclos: Set<string>;
  onVendedorChange: (v: string, c: boolean) => void;
  onDiaChange: (v: string, c: boolean) => void;
  onCicloChange: (v: string, c: boolean) => void;
  onSelectAllVendedores: () => void;
  onDeselectAllVendedores: () => void;
  onSelectAllDias: () => void;
  onDeselectAllDias: () => void;
  onSelectAllCiclos: () => void;
  onDeselectAllCiclos: () => void;
  totalPoints: number;
  visiblePoints: number;
}

export function FilterPanel(props: FilterPanelProps) {
  return (
    <div className="flex h-full flex-col gap-6 bg-sidebar p-4">
      <div>
        <h2 className="text-lg font-bold text-sidebar-foreground">🗺️ Rotas</h2>
        <p className="mt-1 text-xs text-sidebar-foreground/60">
          {props.visiblePoints} de {props.totalPoints} pontos
        </p>
      </div>

      <FilterSection
        title="Vendedor"
        options={props.vendedores}
        selected={props.selectedVendedores}
        onChange={props.onVendedorChange}
        onSelectAll={props.onSelectAllVendedores}
        onDeselectAll={props.onDeselectAllVendedores}
      />

      <FilterSection
        title="Dia"
        options={props.dias}
        selected={props.selectedDias}
        onChange={props.onDiaChange}
        onSelectAll={props.onSelectAllDias}
        onDeselectAll={props.onDeselectAllDias}
      />

      <FilterSection
        title="Ciclo"
        options={props.ciclos}
        selected={props.selectedCiclos}
        onChange={props.onCicloChange}
        onSelectAll={props.onSelectAllCiclos}
        onDeselectAll={props.onDeselectAllCiclos}
      />
    </div>
  );
}
