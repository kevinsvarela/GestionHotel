export interface TourModel {
  id?: number;
  nombre: string;
  descripcion?: string | null;
  duracion_minutos: number;
  precio_persona: number;
  cupo_maximo: number;
  punto_encuentro: string;
  latitud?: number | null;
  longitud?: number | null;
  foto_url?: string | null;
  activo?: number;
}

export interface TourInput {
  nombre: string;
  descripcion: string;
  duracion_minutos: number;
  precio_persona: number;
  cupo_maximo: number;
  punto_encuentro: string;
  latitud: number | null;
  longitud: number | null;
  foto_url: string;
  activo: number;
}

export interface TourConFoto {
  tour: TourInput;
  archivo: File | null;
}
