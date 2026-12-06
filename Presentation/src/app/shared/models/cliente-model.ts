export interface ClienteModel {
  id?: number;
  nombre: string;
  apellidos: string;
  identificacion: string;
  email: string;
  telefono?: string;
  username?: string | null;
  activo?: number;
}

export type ClienteInput = Omit<ClienteModel, 'id' | 'activo' | 'username'>;

export interface HistorialHospedaje {
  id: number;
  codigo: string;
  habitacion: string;
  tipo: string;
  fecha_entrada: string;
  fecha_salida: string;
  estado: string;
  total: number;
  pagado: number;
  saldo: number;
}

export interface HistorialTour {
  id: number;
  codigo: string;
  tour: string;
  fecha_hora_inicio: string;
  personas: number;
  estado: string;
  total: number;
  pagado: number;
  saldo: number;
}

export interface HistorialPago {
  id: number;
  codigo_reserva: string;
  tipo: 'HABITACION' | 'TOUR';
  monto: number;
  moneda: 'CRC' | 'USD';
  tipo_cambio: number;
  metodo: string;
  referencia: string | null;
  pagado_at: string;
  estado: 'VIGENTE' | 'ANULADO';
}

export interface HistorialCliente {
  hospedaje: HistorialHospedaje[];
  tours: HistorialTour[];
  pagos: HistorialPago[];
  saldo: number;
}
