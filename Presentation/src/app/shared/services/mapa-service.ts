import { Injectable, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { MapaDisponibilidad } from '../models/mapa-model';
import { environment } from '../../../environments/environment';

const _SERVIDOR = environment.servidor;

@Injectable({ providedIn: 'root' })
export class MapaService {
  readonly rango = signal<{ desde: string; hasta: string } | null>(null);

  readonly mapa = httpResource<{ data: MapaDisponibilidad }>(() => {
    const rango = this.rango();
    if (rango === null) {
      return undefined;
    }
    return { url: `${_SERVIDOR}/mapa-disponibilidad`, params: { desde: rango.desde, hasta: rango.hasta } };
  });

  consultar(desde: string, hasta: string): void {
    this.rango.set({ desde, hasta });
  }
}
