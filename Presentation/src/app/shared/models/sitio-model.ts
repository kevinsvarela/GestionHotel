import { ReservaHabitacionModel } from './reserva-habitacion-model';
import { ReservaTourModel } from './reserva-tour-model';

export interface TipoPublicoModel {
  id: number;
  nombre: string;
  descripcion: string | null;
  capacidad: number;
  precio_noche: number;
  foto_url: string | null;
  servicios: string | null;
  libres?: number;
}

export interface TourPublicoModel {
  id: number;
  tour_id: number;
  tour_nombre: string;
  descripcion: string | null;
  duracion_minutos: number;
  precio_persona: number;
  punto_encuentro: string;
  latitud: number | null;
  longitud: number | null;
  foto_url: string | null;
  fecha_hora_inicio: string;
  cupo: number;
  disponibles: number;
  guia_nombre: string | null;
  idiomas: string | null;
}

export interface TourDetalleModel {
  id: number;
  nombre: string;
  descripcion: string | null;
  duracion_minutos: number;
  precio_persona: number;
  punto_encuentro: string;
  latitud: number | null;
  longitud: number | null;
  foto_url: string | null;
}

export interface FotoTourModel {
  id: number;
  foto_url: string;
}

export interface FotoPendienteModel {
  id: number;
  tour_id: number;
  tour_nombre: string;
  foto_url: string;
  fecha_subida: string;
  usuario_nombre: string;
}

export interface BusquedaHospedaje {
  entrada: string;
  salida: string;
  huespedes: number;
}

export interface RegistroCliente {
  nombre: string;
  apellidos: string;
  identificacion: string;
  email: string;
  telefono: string;
  username: string;
  password: string;
}

export interface ReservaHospedajeCliente {
  tipo_habitacion_id: number;
  fecha_entrada: string;
  fecha_salida: string;
  huespedes: number;
}

export interface ReservaTourCliente {
  tour_programado_id: number;
  personas: number;
}

export interface RespuestaMisHospedajes {
  data: ReservaHabitacionModel[];
}

export interface RespuestaMisTours {
  data: ReservaTourModel[];
}
