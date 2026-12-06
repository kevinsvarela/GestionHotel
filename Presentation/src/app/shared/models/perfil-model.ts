export interface PerfilModel {
  id: number;
  nombre: string;
  apellidos: string;
  identificacion: string;
  email: string;
  username: string;
  telefono: string | null;
  foto_url: string | null;
}

export type PerfilInput = Pick<PerfilModel, 'nombre' | 'apellidos' | 'username' | 'email'> & { telefono: string };
