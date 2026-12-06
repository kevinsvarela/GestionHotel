import { inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';
import { PerfilInput, PerfilModel } from '../models/perfil-model';
import { environment } from '../../../environments/environment';

const _SERVIDOR = environment.servidor;

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly http = inject(HttpClient);

  //Perfil del cliente que inició sesión (se comparte con el menú del sitio para mostrar su foto)
  readonly perfil = signal<PerfilModel | null>(null);

  cargar() {
    return this.http.get<{ data: PerfilModel }>(`${_SERVIDOR}/perfil`)
      .pipe(tap((respuesta) => this.perfil.set(respuesta.data)));
  }

  guardar(datos: PerfilInput) {
    return this.http.put<{ data: PerfilModel }>(`${_SERVIDOR}/perfil`, datos)
      .pipe(tap((respuesta) => this.perfil.set(respuesta.data)));
  }

  subirFoto(foto: Blob) {
    const datos = new FormData();
    datos.append('foto', foto, 'perfil.jpg');
    return this.http.post<{ data: PerfilModel }>(`${_SERVIDOR}/perfil/foto`, datos)
      .pipe(tap((respuesta) => this.perfil.set(respuesta.data)));
  }

  quitarFoto() {
    return this.http.delete<{ data: PerfilModel }>(`${_SERVIDOR}/perfil/foto`)
      .pipe(tap((respuesta) => this.perfil.set(respuesta.data)));
  }

  limpiar(): void {
    this.perfil.set(null);
  }
}
