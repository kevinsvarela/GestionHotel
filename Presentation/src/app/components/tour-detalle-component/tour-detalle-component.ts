import { Component, computed, ElementRef, inject, OnInit, viewChild } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { SitioService } from '../../shared/services/sitio-service';
import { FotoService } from '../../shared/services/foto-service';
import { AuthService } from '../../shared/services/auth-service';
import { Roles } from '../../shared/models/roles';
import { TourPublicoModel } from '../../shared/models/sitio-model';
import { DuracionPipe } from '../../shared/helpers/pipes/duracion-pipe';
import { FechaPipe } from '../../shared/helpers/pipes/fecha-pipe';
import { FrmReservarTour } from '../forms/frm-reservar-tour/frm-reservar-tour';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';

const FOTO_PORTADA = 'resources/Cascade.jpg';

@Component({
  imports: [RouterLink, MatButtonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule,
    CurrencyPipe, DuracionPipe, FechaPipe],
  selector: 'app-tour-detalle-component',
  styleUrl: './tour-detalle-component.css',
  templateUrl: './tour-detalle-component.html',
})
export class TourDetalleComponent implements OnInit {
  readonly srvSitio = inject(SitioService);
  private readonly srvAuth = inject(AuthService);
  private readonly srvFoto = inject(FotoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  private readonly carrusel = viewChild<ElementRef<HTMLElement>>('carrusel');

  private tourId = 0;

  readonly tour = computed(() => this.srvSitio.tourDetalle.hasValue() ? this.srvSitio.tourDetalle.value().data : null);
  readonly errorTour = computed(() => {
    const error = this.srvSitio.tourDetalle.error() as HttpErrorResponse | undefined;
    if (!error) {
      return '';
    }
    return error.status === 404 ? 'Este tour no existe o no está disponible.' : `El servidor respondió con error ${error.status}. Intente de nuevo en un momento.`;
  });
  readonly fotos = computed(() => this.srvSitio.fotosTour.hasValue() ? this.srvSitio.fotosTour.value().data : []);

  //Las salidas del tour salen de la lista pública de tours con espacio
  readonly salidas = computed<TourPublicoModel[]>(() => this.srvSitio.tours.hasValue()
    ? this.srvSitio.tours.value().data.filter((salida) => salida.tour_id === this.tourId)
    : []);

  readonly portada = computed(() => this.srvFoto.url(this.tour()?.foto_url || FOTO_PORTADA));

  ngOnInit(): void {
    this.tourId = Number(this.route.snapshot.paramMap.get('id'));
    this.srvSitio.verTour(this.tourId);
    this.srvSitio.tourDetalle.reload();
    this.srvSitio.fotosTour.reload();
    this.srvSitio.tours.reload();
    window.scrollTo({ top: 0 });
  }

  urlFoto(ruta: string): string {
    return this.srvFoto.url(ruta);
  }

  mover(direccion: number): void {
    const el = this.carrusel()?.nativeElement;
    el?.scrollBy({ left: direccion * el.clientWidth * 0.8, behavior: 'smooth' });
  }

  reservar(salida: TourPublicoModel): void {
    if (!this.puedeParticipar()) {
      return;
    }
    this.dialog.open<FrmReservarTour, TourPublicoModel, number | false | undefined>(FrmReservarTour, {
      width: '92vw',
      maxWidth: '30rem',
      panelClass: 'dialogo-hotel',
      autoFocus: false,
      data: salida,
    }).afterClosed().subscribe((personas) => {
      if (personas === undefined || personas === false) {
        return;
      }
      this.srvSitio.reservarTour({ tour_programado_id: salida.id, personas }).subscribe({
        next: (respuesta) => {
          this.srvSitio.tours.reload();
          this.dialog.open(DialogoGeneral, {
            width: '90vw',
            maxWidth: '24rem',
            data: {
              icono: 'check',
              texto: `Reserva ${respuesta?.data?.codigo ?? ''} registrada.\nQueda pendiente hasta que recepción la confirme. Puede verla en Mis reservas.`,
              textoAceptar: ' Ver mis reservas ',
              textoCancelar: ' Seguir aquí ',
            },
          }).afterClosed().subscribe((ver) => {
            if (ver === true) {
              this.router.navigate(['/mis-reservas']);
            }
          });
        },
        error: (error: HttpErrorResponse) => this.avisar('error', this.mensajeError(error, 'No se pudo registrar la reserva')),
      });
    });
  }

  elegirFoto(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo || !this.puedeParticipar()) {
      return;
    }
    const problema = this.srvFoto.validar(archivo);
    if (problema !== '') {
      this.avisar('error', problema);
      return;
    }
    this.srvSitio.subirFotoTour(this.tourId, archivo).subscribe({
      next: () => this.avisar('check', '¡Gracias! Su foto se publicará cuando el personal del hotel la apruebe.'),
      error: (error: HttpErrorResponse) => this.avisar('error', this.mensajeError(error, 'No se pudo subir la foto')),
    });
  }

  private puedeParticipar(): boolean {
    if (!this.srvAuth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { volver: this.router.url } });
      return false;
    }
    if (Number(this.srvAuth.userActualS().rol_id) !== Roles.Cliente) {
      this.avisar('info', 'Esta acción es para clientes. El personal usa el sistema administrativo.');
      return false;
    }
    return true;
  }

  private avisar(icono: string, texto: string): void {
    this.dialog.open(DialogoGeneral, {
      width: '90vw',
      maxWidth: '24rem',
      data: { icono: icono, texto: texto, textoAceptar: ' Aceptar ' },
    });
  }

  private mensajeError(error: HttpErrorResponse, porDefecto: string): string {
    if (typeof error.error?.error === 'string') {
      return error.error.error;
    }
    const errores = error.error?.errors;
    return errores ? Object.values(errores).join('\n') : porDefecto;
  }
}
