export type ResultadoBitacora = 'EXITO' | 'FALLO';

export interface BitacoraModel {
  id: number;
  fecha_hora: string;
  usuario_id: number | null;
  usuario_nombre: string | null;
  rol_id: number | null;
  rol_nombre: string | null;
  accion: string;
  modulo: string;
  registro_id: string | null;
  metodo_http: string;
  ruta: string;
  resultado: ResultadoBitacora;
  codigo_http: number;
  ip: string | null;
}
