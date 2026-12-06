import { Injectable, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { BitacoraModel } from '../models/bitacora-model';
import { environment } from '../../../environments/environment';

type ParametrosBitacora = Record<string, string | number | boolean>;
const _SERVIDOR = environment.servidor;

interface RespuestaBitacora {
  data: BitacoraModel[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
  };
}

//La bitácora es de solo lectura: no hay métodos para crear, editar ni borrar
@Injectable({ providedIn: 'root' })
export class BitacoraService {
  private readonly parametros = signal<ParametrosBitacora | null>(null);
  readonly offset = signal(0);
  readonly limit = signal(20);

  readonly registros = httpResource<RespuestaBitacora>(() => {
    const parametros = this.parametros();
    if (parametros === null) {
      return undefined;
    }

    return {
      url: `${_SERVIDOR}/bitacora/filter/${this.offset()}/${this.limit()}`,
      params: parametros,
    };
  });

  filtrar(parametros: ParametrosBitacora): void {
    this.offset.set(0);
    this.parametros.set({ ...parametros });
  }

  cambiarPagina(offset: number, limit: number): void {
    this.offset.set(offset);
    this.limit.set(limit);
  }
}
