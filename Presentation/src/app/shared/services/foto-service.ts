import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../../environments/environment';

const _SERVIDOR = environment.servidor;

export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
export const TAMANO_MAXIMO_FOTO = 2 * 1024 * 1024;

@Injectable({ providedIn: 'root' })
export class FotoService {
  private readonly http = inject(HttpClient);

  subir(archivo: File): Observable<string> {
    const datos = new FormData();
    datos.append('foto', archivo);
    return this.http.post<{ data: { foto_url: string } }>(`${_SERVIDOR}/fotos`, datos)
      .pipe(map((respuesta) => respuesta.data.foto_url));
  }

  url(ruta: string | null | undefined): string {
    if (!ruta || !(ruta.startsWith('resources/fotos/') || ruta.startsWith('resources/profile/')) || !Capacitor.isNativePlatform()) {
      return ruta ?? '';
    }
    return `${new URL(_SERVIDOR).origin}/${ruta}`;
  }

  validar(archivo: File): string {
    if (!TIPOS_FOTO.includes(archivo.type)) {
      return 'La foto debe ser JPG, PNG o WEBP';
    }
    if (archivo.size > TAMANO_MAXIMO_FOTO) {
      return 'La foto debe pesar máximo 2 MB';
    }
    return '';
  }
}
