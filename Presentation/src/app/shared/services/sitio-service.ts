import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { ComprobanteCorreoService } from './comprobante-correo-service';
import { environment } from '../../../environments/environment';
import {
  BusquedaHospedaje, RegistroCliente, ReservaHospedajeCliente, ReservaTourCliente,
  FotoTourModel, RespuestaMisHospedajes, RespuestaMisTours, TipoPublicoModel, TourDetalleModel, TourPublicoModel
} from '../models/sitio-model';

const _SERVIDOR = environment.servidor;

@Injectable({ providedIn: 'root' })
export class SitioService {
  private readonly http = inject(HttpClient);
  private readonly srvCorreo = inject(ComprobanteCorreoService);
  private readonly busqueda = signal<BusquedaHospedaje | null>(null);
  private readonly verMisReservas = signal(false);

  readonly tipos = httpResource<{ data: TipoPublicoModel[] }>(() => `${_SERVIDOR}/publico/tipos-habitacion`);

  readonly tours = httpResource<{ data: TourPublicoModel[] }>(() => `${_SERVIDOR}/publico/tours`);

  private readonly tourActual = signal(0);
  private readonly tipoActual = signal(0);

  readonly tourDetalle = httpResource<{ data: TourDetalleModel }>(() =>
    this.tourActual() > 0 ? `${_SERVIDOR}/publico/tours/${this.tourActual()}` : undefined);

  readonly fotosTour = httpResource<{ data: FotoTourModel[] }>(() =>
    this.tourActual() > 0 ? `${_SERVIDOR}/publico/tours/${this.tourActual()}/fotos` : undefined);

  readonly fotosTipo = httpResource<{ data: FotoTourModel[] }>(() =>
    this.tipoActual() > 0 ? `${_SERVIDOR}/publico/tipos-habitacion/${this.tipoActual()}/fotos` : undefined);

  readonly disponibles = httpResource<{ data: TipoPublicoModel[] }>(() => {
    const busqueda = this.busqueda();
    if (busqueda === null) {
      return undefined;
    }
    return {
      url: `${_SERVIDOR}/publico/disponibilidad`,
      params: { entrada: busqueda.entrada, salida: busqueda.salida, huespedes: busqueda.huespedes },
    };
  });

  readonly misHospedajes = httpResource<RespuestaMisHospedajes>(() =>
    this.verMisReservas() ? `${_SERVIDOR}/reservas-habitacion/filter/0/100` : undefined);

  readonly misTours = httpResource<RespuestaMisTours>(() =>
    this.verMisReservas() ? `${_SERVIDOR}/reservas-tour/filter/0/100` : undefined);

  busquedaActual() {
    return this.busqueda();
  }

  verTipo(id: number): void {
    this.tipoActual.set(id);
  }

  verTour(id: number): void {
    this.tourActual.set(id);
  }

  subirFotoTour(tourId: number, archivo: File) {
    const datos = new FormData();
    datos.append('tour_id', String(tourId));
    datos.append('foto', archivo);
    return this.http.post<{ data: { id: number } }>(`${_SERVIDOR}/fotos-tour`, datos);
  }

  buscar(busqueda: BusquedaHospedaje | null): void {
    this.busqueda.set(busqueda);
  }

  cargarMisReservas(): void {
    this.verMisReservas.set(true);
    this.misHospedajes.reload();
    this.misTours.reload();
  }

  registrar(datos: RegistroCliente) {
    return this.http.post<{ message: string }>(`${_SERVIDOR}/auth/registro`, datos);
  }

  reservarHospedaje(datos: ReservaHospedajeCliente) {
    return this.http.post<any>(`${_SERVIDOR}/reservas-habitacion`, datos).pipe(this.srvCorreo.alCrear('habitacion'));
  }

  reservarTour(datos: ReservaTourCliente) {
    return this.http.post<any>(`${_SERVIDOR}/reservas-tour`, datos).pipe(this.srvCorreo.alCrear('tour'));
  }

  cancelarHospedaje(id: number) {
    return this.http.patch<any>(`${_SERVIDOR}/reservas-habitacion/${id}/cancelar`, {});
  }

  cancelarTour(id: number) {
    return this.http.patch<any>(`${_SERVIDOR}/reservas-tour/${id}/cancelar`, {});
  }
}
