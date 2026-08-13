import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Maximize2, Minimize2 } from 'lucide-react';
import type { RouteGroup } from '@/types/route';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils'; // Utilitário padrão do shadcn para classes

interface RouteTableProps {
  groups: RouteGroup[];
  searchCode?: string;
}

export function RouteTable({ groups, searchCode }: RouteTableProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isFullHeight, setIsFullHeight] = useState(false); // Novo estado

  const filteredGroups = useMemo(() => {
  if (!searchCode?.trim()) return groups;

  const normalizeText = (value?: string) =>
    (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const term = normalizeText(searchCode.trim());

  return groups
    .map(g => ({
      ...g,
      points: g.points.filter(p => {
        const codigo = normalizeText(p.codigo);
        const endereco = normalizeText(p.endereco);

        return (
          codigo.includes(term) ||
          endereco.includes(term)
        );
      }),
    }))
    .filter(g => g.points.length > 0);
}, [groups, searchCode]);

  return (
    <div 
      className={cn(
        "transition-all duration-300 ease-in-out border-t border-border bg-card flex flex-col",
        isFullHeight 
          ? "absolute inset-0 z-[1001] h-full" // Maximizado (cobre tudo)
          : isExpanded 
            ? "h-[400px] relative" // Aberto normal
            : "h-12 relative"      // Minimizado (só a faixinha)
      )}
    >
      {/* CABEÇALHO DA TABELA - Onde ficam os botões */}
      <div 
        className="flex items-center justify-between p-3 bg-muted/80 border-b shrink-0 cursor-pointer"
        onClick={() => !isFullHeight && setIsExpanded(!isExpanded)} // Clicar na barra também abre/fecha
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold uppercase tracking-tight">
            Lista de Rotas
          </span>
          <div className="bg-primary text-primary-foreground text-[10px] px-2 py-0.5 rounded-full">
            {filteredGroups.length}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {/* BOTÃO 1: MAXIMIZAR (Aumenta para a tela toda) */}
          <Button 
            variant="outline" 
            size="sm" 
            className="h-8 gap-1.5 text-xs bg-background"
            onClick={(e) => {
              e.stopPropagation(); // Impede de fechar ao clicar no botão
              setIsFullHeight(!isFullHeight);
              if (!isExpanded) setIsExpanded(true);
            }}
          >
            {isFullHeight ? (
              <> <Minimize2 className="h-3.5 w-3.5" /> Sair do Full </>
            ) : (
              <> <Maximize2 className="h-3.5 w-3.5" /> Maximizar </>
            )}
          </Button>

          {/* BOTÃO 2: MINIMIZAR/EXPANDIR (Recolhe a aba) */}
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-8 w-8 p-0"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(!isExpanded);
              if (isFullHeight) setIsFullHeight(false);
            }}
          >
            {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Área da Tabela */}
      <div className={cn(
        "overflow-auto flex-1",
        !isExpanded && !isFullHeight && "hidden" // Esconde o corpo se minimizado (e não em full)
      )}>
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10">
            <TableRow>
              <TableHead className="w-10 text-center">#</TableHead>
              <TableHead>Vendedor</TableHead>
              <TableHead>Dia</TableHead>
              <TableHead className="w-16 text-center">Ordem</TableHead>
              <TableHead>Código</TableHead>
              <TableHead className="min-w-[200px]">Endereço</TableHead>
              <TableHead>Ciclo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredGroups.flatMap((group) =>
              group.points.map((point, i) => (
                <TableRow key={`${group.vendedor}-${group.dia}-${point.codigo}-${i}`}>
                  <TableCell className="text-center">
                    <span
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
                      style={{ backgroundColor: group.color, color: '#fff' }}
                    >
                      {i + 1}
                    </span>
                  </TableCell>
                  <TableCell className="font-medium">{point.vendedor}</TableCell>
                  <TableCell>{point.dia}</TableCell>
                  <TableCell className="text-center">{i + 1}</TableCell>
                  <TableCell>{point.codigo || '-'}</TableCell>
                  <TableCell>{point.endereco || '-'}</TableCell>
                  <TableCell>{point.ciclo || '-'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
