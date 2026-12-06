export interface MapaHabitacion {
  id: number;
  numero: string;
  piso: number;
  estado: string;
  tipo: string;
}

export interface MapaReserva {
  id: number;
  codigo: string;
  habitacion_id: number;
  cliente: string;
  fecha_entrada: string;
  fecha_salida: string;
  estado: string;
}

export interface MapaDisponibilidad {
  desde: string;
  hasta: string;
  habitaciones: MapaHabitacion[];
  reservas: MapaReserva[];
}
