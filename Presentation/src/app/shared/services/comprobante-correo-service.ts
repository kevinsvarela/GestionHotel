import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import QRCode from 'qrcode';
import { environment } from '../../../environments/environment';
import { ReservaHabitacionModel } from '../models/reserva-habitacion-model';
import { ReservaTourModel } from '../models/reserva-tour-model';
import { HorarioService } from './horario-service';
import { PrintService } from './print.service';

const _SERVIDOR = environment.servidor;

type TipoReserva = 'habitacion' | 'tour';

function aFecha(valor: string): Date {
  return new Date(valor.length === 10 ? `${valor}T00:00:00` : valor.replace(' ', 'T'));
}

function dinero(valor: unknown): string {
  return '₡' + Number(valor ?? 0).toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, ' ');
}

//Cuando se crea una reserva, arma el comprobante en PDF (con el QR de check-in) y le pide a Business que lo envíe al cliente por correo
@Injectable({ providedIn: 'root' })
export class ComprobanteCorreoService {
  private readonly http = inject(HttpClient);
  private readonly srvPrint = inject(PrintService);
  private readonly srvHorario = inject(HorarioService);

  //Se agrega al final de la petición que crea la reserva: el correo es un extra y nunca hace fallar la reserva
  alCrear<T>(tipo: TipoReserva): (origen: Observable<T>) => Observable<T> {
    return (origen) => origen.pipe(tap((respuesta) => {
      const creada = (respuesta as { data?: { id?: number; codigo?: string } } | null)?.data;
      if (creada?.id !== undefined && creada.codigo) {
        this.enviar(tipo, creada.id, creada.codigo).catch(() => undefined);
      }
    }));
  }

  private async enviar(tipo: TipoReserva, id: number, codigo: string): Promise<void> {
    const recurso = tipo === 'habitacion' ? 'reservas-habitacion' : 'reservas-tour';
    const respuesta = await new Promise<{ data: (ReservaHabitacionModel | ReservaTourModel)[] }>((resolve, reject) => {
      this.http.get<{ data: (ReservaHabitacionModel | ReservaTourModel)[] }>(
        `${_SERVIDOR}/${recurso}/filter/0/1`, { params: { codigo } }).subscribe({ next: resolve, error: reject });
    });
    const reserva = respuesta.data[0];
    if (reserva === undefined) {
      return;
    }

    const filas = tipo === 'habitacion'
      ? this.filasHospedaje(reserva as ReservaHabitacionModel)
      : this.filasTour(reserva as ReservaTourModel);
    const qr = await QRCode.toDataURL(codigo, { margin: 1, width: 256 });
    const pdf = this.srvPrint.pdfBase64({
      titulo: 'Comprobante de reserva',
      subtitulo: `Reserva ${codigo}`,
      resumen: [`Total: ${dinero(reserva.total)}`],
      secciones: [{ titulo: 'Datos de la reserva', columnas: ['Dato', 'Detalle'], filas }],
      marca: 'Hotel Caribe',
      qr,
    });

    await new Promise<void>((resolve, reject) => {
      this.http.post(`${_SERVIDOR}/${recurso}/${id}/correo`, { pdf }).subscribe({ next: () => resolve(), error: reject });
    });
  }

  private filasHospedaje(reserva: ReservaHabitacionModel): string[][] {
    const noches = Math.round((aFecha(reserva.fecha_salida).getTime() - aFecha(reserva.fecha_entrada).getTime()) / 86400000);
    return [
      ['Cliente', `${reserva.cliente_nombre ?? ''} ${reserva.cliente_apellidos ?? ''}`],
      ['Habitación', reserva.tipo_habitacion_nombre ?? ''],
      ['Entrada', `${aFecha(reserva.fecha_entrada).toLocaleDateString('es-CR')} desde las ${this.srvHorario.checkinTexto()}`],
      ['Salida', `${aFecha(reserva.fecha_salida).toLocaleDateString('es-CR')} hasta las ${this.srvHorario.checkoutTexto()}`],
      ['Noches', String(noches)],
      ['Huéspedes', String(reserva.huespedes)],
    ];
  }

  private filasTour(reserva: ReservaTourModel): string[][] {
    return [
      ['Cliente', `${reserva.cliente_nombre ?? ''} ${reserva.cliente_apellidos ?? ''}`],
      ['Tour', reserva.tour_nombre ?? ''],
      ['Salida', aFecha(reserva.fecha_hora_inicio ?? '').toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' })],
      ['Personas', String(reserva.personas)],
    ];
  }
}
