import { Component, computed, inject, OnInit } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { SitioService } from '../../shared/services/sitio-service';
import { AuthService } from '../../shared/services/auth-service';
import { HorarioService } from '../../shared/services/horario-service';
import { PrintService } from '../../shared/services/print.service';
import { ReservaHabitacionModel } from '../../shared/models/reserva-habitacion-model';
import { ReservaTourModel } from '../../shared/models/reserva-tour-model';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FechaPipe } from '../../shared/helpers/pipes/fecha-pipe';

const ESTADOS: Record<string, { texto: string; clase: string }> = {
  PENDIENTE: { texto: 'Pendiente de confirmar', clase: 'estado-amarillo' },
  CONFIRMADA: { texto: 'Confirmada', clase: 'estado-turquesa' },
  EN_CURSO: { texto: 'Hospedado', clase: 'estado-verde' },
  FINALIZADA: { texto: 'Finalizada', clase: 'estado-gris' },
  CANCELADA: { texto: 'Cancelada', clase: 'estado-rojo' },
  NO_SE_PRESENTO: { texto: 'No se presentó', clase: 'estado-rojo' },
};

function dinero(valor: unknown): string {
  const texto = Number(valor ?? 0).toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, ' ');
  return '₡' + texto;
}

function aFecha(valor: string | undefined): Date {
  const texto = valor ?? '';
  return new Date(texto.length === 10 ? `${texto}T00:00:00` : texto.replace(' ', 'T'));
}

@Component({
  imports: [RouterModule, MatButtonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, CurrencyPipe, FechaPipe],
  selector: 'app-mis-reservas-component',
  styleUrl: './mis-reservas-component.css',
  templateUrl: './mis-reservas-component.html',
})
export class MisReservasComponent implements OnInit {
  readonly srvSitio = inject(SitioService);
  readonly srvAuth = inject(AuthService);
  readonly srvHorario = inject(HorarioService);
  private readonly dialog = inject(MatDialog);
  private readonly srvPrint = inject(PrintService);

  readonly hospedajes = computed(() => this.srvSitio.misHospedajes.hasValue() ? this.srvSitio.misHospedajes.value().data : []);
  readonly tours = computed(() => this.srvSitio.misTours.hasValue() ? this.srvSitio.misTours.value().data : []);
  readonly cargando = computed(() => this.srvSitio.misHospedajes.isLoading() || this.srvSitio.misTours.isLoading());

  readonly saldoTotal = computed(() =>
    [...this.hospedajes(), ...this.tours()]
      .filter((reserva) => reserva.estado !== 'CANCELADA')
      .reduce((suma, reserva) => suma + this.saldo(reserva), 0));

  ngOnInit(): void {
    this.srvSitio.cargarMisReservas();
  }

  fecha(valor: string | undefined): Date {
    return aFecha(valor);
  }

  estado(valor: string) {
    return ESTADOS[valor] ?? { texto: valor, clase: 'estado-gris' };
  }

  noches(reserva: ReservaHabitacionModel): number {
    return Math.round((aFecha(reserva.fecha_salida).getTime() - aFecha(reserva.fecha_entrada).getTime()) / 86400000);
  }

  saldo(reserva: ReservaHabitacionModel | ReservaTourModel): number {
    return Math.max(Number(reserva.total ?? 0) - Number(reserva.pagado ?? 0), 0);
  }

  puedeCancelarHospedaje(reserva: ReservaHabitacionModel): boolean {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return (reserva.estado === 'PENDIENTE' || reserva.estado === 'CONFIRMADA') && aFecha(reserva.fecha_entrada) > hoy;
  }

  puedeCancelarTour(reserva: ReservaTourModel): boolean {
    return (reserva.estado === 'PENDIENTE' || reserva.estado === 'CONFIRMADA')
      && aFecha(reserva.fecha_hora_inicio) > new Date();
  }

  cancelarHospedaje(reserva: ReservaHabitacionModel): void {
    this.confirmarCancelacion(`¿Cancelar la reserva ${reserva.codigo} de ${reserva.tipo_habitacion_nombre}?`,
      () => this.srvSitio.cancelarHospedaje(reserva.id!));
  }

  cancelarTour(reserva: ReservaTourModel): void {
    this.confirmarCancelacion(`¿Cancelar la reserva ${reserva.codigo} del tour ${reserva.tour_nombre}?`,
      () => this.srvSitio.cancelarTour(reserva.id!));
  }

  comprobanteHospedaje(reserva: ReservaHabitacionModel): void {
    const asignada = reserva.estado === 'CONFIRMADA' || reserva.estado === 'EN_CURSO' || reserva.estado === 'FINALIZADA';
    this.descargarComprobante(reserva, [
      ['Cliente', `${reserva.cliente_nombre ?? ''} ${reserva.cliente_apellidos ?? ''}`],
      ['Identificación', reserva.cliente_identificacion ?? ''],
      ['Habitación', asignada ? `${reserva.habitacion_numero ?? ''} · ${reserva.tipo_habitacion_nombre ?? ''}` : reserva.tipo_habitacion_nombre ?? ''],
      ['Entrada', `${aFecha(reserva.fecha_entrada).toLocaleDateString('es-CR')} desde las ${this.srvHorario.checkinTexto()}`],
      ['Salida', `${aFecha(reserva.fecha_salida).toLocaleDateString('es-CR')} hasta las ${this.srvHorario.checkoutTexto()}`],
      ['Noches', String(this.noches(reserva))],
      ['Huéspedes', String(reserva.huespedes)],
      ['Estado', this.estado(reserva.estado).texto],
    ]);
  }

  comprobanteTour(reserva: ReservaTourModel): void {
    this.descargarComprobante(reserva, [
      ['Cliente', `${reserva.cliente_nombre ?? ''} ${reserva.cliente_apellidos ?? ''}`],
      ['Identificación', reserva.cliente_identificacion ?? ''],
      ['Tour', reserva.tour_nombre ?? ''],
      ['Salida', aFecha(reserva.fecha_hora_inicio).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' })],
      ['Personas', String(reserva.personas)],
      ['Estado', this.estado(reserva.estado).texto],
    ]);
  }

  private descargarComprobante(reserva: ReservaHabitacionModel | ReservaTourModel, filas: string[][]): void {
    this.srvPrint.imprimir({
      titulo: 'Comprobante de reserva',
      subtitulo: `Reserva ${reserva.codigo ?? ''}`,
      resumen: [`Total: ${dinero(reserva.total)}`, `Pagado: ${dinero(reserva.pagado)}`, `Saldo: ${dinero(this.saldo(reserva))}`],
      secciones: [{ titulo: 'Datos de la reserva', columnas: ['Dato', 'Detalle'], filas }],
      archivo: `comprobante-${reserva.codigo ?? reserva.id}`,
      marca: 'Hotel Caribe',
    }, true);
  }

  private confirmarCancelacion(texto: string, cancelar: () => Observable<unknown>): void {
    this.dialog.open(DialogoGeneral, {
      width: '90vw',
      maxWidth: '24rem',
      data: { icono: 'event_busy', texto, textoAceptar: ' Sí, cancelar ', textoCancelar: ' Volver ' },
    }).afterClosed().subscribe((confirmado) => {
      if (confirmado !== true) {
        return;
      }
      cancelar().subscribe({
        complete: () => {
          this.srvSitio.cargarMisReservas();
          this.avisar('check', 'Reserva cancelada');
        },
        error: (error: HttpErrorResponse) => {
          this.avisar('error', typeof error.error?.error === 'string' ? error.error.error : 'No se pudo cancelar la reserva');
        },
      });
    });
  }

  private avisar(icono: string, texto: string): void {
    this.dialog.open(DialogoGeneral, {
      width: '90vw',
      maxWidth: '24rem',
      data: { icono, texto, textoAceptar: ' Aceptar ' },
    });
  }
}
