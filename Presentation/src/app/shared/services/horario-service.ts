import { computed, Injectable } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { HorarioModel } from '../models/horario-model';

const _SERVIDOR = environment.servidor;

function aFecha(valor: string): Date {
  return new Date(valor.length === 10 ? `${valor}T00:00:00` : valor.replace(' ', 'T'));
}

function horaTexto(hora: string): string {
  return new Date(`2000-01-01T${hora}:00`).toLocaleTimeString('es-CR', { hour: 'numeric', minute: '2-digit' });
}

@Injectable({ providedIn: 'root' })
export class HorarioService {
  readonly horario = httpResource<{ data: HorarioModel }>(() => `${_SERVIDOR}/publico/horario`);

  readonly checkin = computed(() => this.horario.hasValue() ? this.horario.value().data.checkin : '14:00');
  readonly checkout = computed(() => this.horario.hasValue() ? this.horario.value().data.checkout : '12:00');
  readonly checkinTexto = computed(() => horaTexto(this.checkin()));
  readonly checkoutTexto = computed(() => horaTexto(this.checkout()));

  llegadaAnticipada(fechaEntrada: string, momento: string | Date): boolean {
    const limite = aFecha(`${fechaEntrada.substring(0, 10)} ${this.checkin()}:00`);
    const llegada = momento instanceof Date ? momento : aFecha(momento);
    return llegada < limite;
  }

  salidaTardia(fechaSalida: string, momento: string | Date): boolean {
    const limite = aFecha(`${fechaSalida.substring(0, 10)} ${this.checkout()}:00`);
    const salida = momento instanceof Date ? momento : aFecha(momento);
    return salida > limite;
  }
}
