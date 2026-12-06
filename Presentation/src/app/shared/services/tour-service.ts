import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { of, switchMap } from 'rxjs';
import { TourConFoto, TourModel } from '../models/tour-model';
import { FotoPendienteModel } from '../models/sitio-model';
import { FotoService } from './foto-service';
import { environment } from '../../../environments/environment';

type ParametrosTour = Record<string, string | number | boolean>;
const _SERVIDOR = environment.servidor;

interface RespuestaTours {
  data: TourModel[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
  };
}

interface RespuestaTour {
  data: TourModel | null;
}

@Injectable({ providedIn: 'root' })
export class TourService {
  private readonly http = inject(HttpClient);
  private readonly srvFoto = inject(FotoService);
  private readonly parametros = signal<ParametrosTour | null>(null);
  private readonly tourId = signal<number | null>(null);
  readonly offset = signal(0);
  readonly limit = signal(5);

  readonly tours = httpResource<RespuestaTours>(() => {
    const parametros = this.parametros();
    if (parametros === null) {
      return undefined;
    }

    return {
      url: `${_SERVIDOR}/tours/filter/${this.offset()}/${this.limit()}`,
      params: parametros,
    };
  });

  readonly fotosPendientes = httpResource<{ data: FotoPendienteModel[] }>(() => `${_SERVIDOR}/fotos-tour/pendientes`);

  readonly todos = httpResource<{ data: TourModel[] }>(() => `${_SERVIDOR}/tours`);

  readonly tourPorId = httpResource<RespuestaTour>(() => {
    const id = this.tourId();
    return id === null ? undefined : `${_SERVIDOR}/tours/${id}`;
  });

  filtrar(parametros: ParametrosTour): void {
    this.offset.set(0);
    this.parametros.set({ ...parametros });
  }

  cambiarPagina(offset: number, limit: number): void {
    this.offset.set(offset);
    this.limit.set(limit);
  }

  buscarPorId(id: number | null): void {
    this.tourId.set(id);
  }

  guardar(datos: TourConFoto, id?: number) {
    const foto = datos.archivo !== null ? this.srvFoto.subir(datos.archivo) : of(datos.tour.foto_url);

    return foto.pipe(
      switchMap((fotoUrl) => {
        const tour = { ...datos.tour, foto_url: fotoUrl };
        if (id !== undefined) {
          return this.http.put<any>(`${_SERVIDOR}/tours/${id}`, tour);
        } else {
          return this.http.post<any>(`${_SERVIDOR}/tours`, tour);
        }
      })
    );
  }

  resolverFoto(id: number, estado: 'APROBADA' | 'RECHAZADA') {
    return this.http.patch<any>(`${_SERVIDOR}/fotos-tour/${id}`, { estado });
  }

  eliminar(id: number) {
    return this.http.delete<any>(`${_SERVIDOR}/tours/${id}`);
  }
}
