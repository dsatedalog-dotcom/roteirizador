export interface RoutePoint {
  vendedor: string;
  codigo: string;
  endereco: string;
  dia: string;
  ordem: number;
  lat: number;
  lng: number;
  ciclo: string;
}

export interface RouteGroup {
  vendedor: string;
  dia: string;
  points: RoutePoint[];
  color: string;
}
