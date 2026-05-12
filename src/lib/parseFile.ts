import * as XLSX from 'xlsx';
import type { RoutePoint } from '@/types/route';

function normalizeKey(key: string): string {
  return key.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function findColumn(headers: Record<string, string>, candidates: string[]): string | undefined {
  for (const [key, val] of Object.entries(headers)) {
    const norm = normalizeKey(val);
    if (candidates.some(c => norm === c || norm.includes(c))) return key;
  }
  return undefined;
}

function normalizeCicloValue(value: unknown): string {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

export function parseSpreadsheet(file: File): Promise<RoutePoint[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);

        if (rows.length === 0) {
          reject(new Error('Planilha vazia'));
          return;
        }

        const headerMap: Record<string, string> = {};
        Object.keys(rows[0]).forEach(k => { headerMap[k] = k; });

        const colVendedor = findColumn(headerMap, ['vendedor']);
        const colCodigo = findColumn(headerMap, ['codigo', 'cod']);
        const colEndereco = findColumn(headerMap, ['endereco', 'endereço', 'address']);
        const colDia = findColumn(headerMap, ['dia', 'day']);
        const colOrdem = findColumn(headerMap, ['ordem', 'order']);
        const colLat = findColumn(headerMap, ['lat', 'latitude']);
        const colLng = findColumn(headerMap, ['long', 'lng', 'longitude']);
        const colCiclo = findColumn(headerMap, ['ciclo']);

        if (!colLat || !colLng) {
          reject(new Error('Colunas LAT/LONG não encontradas'));
          return;
        }

        const points: RoutePoint[] = rows
          .map((row, idx) => {
            const rawOrdem = colOrdem ? row[colOrdem] : undefined;
            const parsedOrdem = rawOrdem !== undefined && rawOrdem !== null && String(rawOrdem).trim() !== ''
              ? Number(String(rawOrdem).replace(',', '.'))
              : NaN;
            // Se não houver ordem válida na planilha, usa a posição da linha (1-based)
            const ordem = !isNaN(parsedOrdem) ? parsedOrdem : idx + 1;
            return {
              vendedor: String(row[colVendedor!] ?? 'N/A'),
              codigo: String(row[colCodigo!] ?? ''),
              endereco: String(row[colEndereco!] ?? ''),
              dia: String(row[colDia!] ?? ''),
              ordem,
              lat: parseFloat(String(row[colLat]).replace(',', '.')),
              lng: parseFloat(String(row[colLng]).replace(',', '.')),
              ciclo: normalizeCicloValue(row[colCiclo!]),
            };
          })
          .filter(p => !isNaN(p.lat) && !isNaN(p.lng));

        resolve(points);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
    reader.readAsArrayBuffer(file);
  });
}
