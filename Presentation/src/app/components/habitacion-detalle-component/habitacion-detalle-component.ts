import { Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { form, FormField, FormRoot, max, min, required, validate } from '@angular/forms/signals';
import { SitioService } from '../../shared/services/sitio-service';
import { FotoService } from '../../shared/services/foto-service';
import { AuthService } from '../../shared/services/auth-service';
import { Roles } from '../../shared/models/roles';
import { BusquedaHospedaje, TipoPublicoModel } from '../../shared/models/sitio-model';
import { FechaPipe } from '../../shared/helpers/pipes/fecha-pipe';
import { FrmReservarHospedaje } from '../forms/frm-reservar-hospedaje/frm-reservar-hospedaje';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';

const FOTO_PORTADA = 'resources/Beach.jpg';
const MAX_HUESPEDES = 10;

function fechaTexto(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

@Component({
  imports: [RouterLink, MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatProgressSpinnerModule, MatDatepickerModule, FormRoot, FormField, CurrencyPipe, FechaPipe],
  selector: 'app-habitacion-detalle-component',
  styleUrl: './habitacion-detalle-component.css',
  templateUrl: './habitacion-detalle-component.html',
})
export class HabitacionDetalleComponent implements OnInit {
  readonly srvSitio = inject(SitioService);
  private readonly srvAuth = inject(AuthService);
  private readonly srvFoto = inject(FotoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  private readonly carrusel = viewChild<ElementRef<HTMLElement>>('carrusel');

  readonly hoy = fechaTexto(new Date());
  readonly minimo = new Date(`${this.hoy}T00:00:00`);
  readonly tipoId = signal(0);
  readonly busqueda = signal<BusquedaHospedaje | null>(null);

  objBusqueda = signal<BusquedaHospedaje>({ entrada: '', salida: '', huespedes: 2 });

  frmBusqueda = form(this.objBusqueda, (s) => {
    required(s.entrada, { message: 'Elija la fecha de llegada' });
    validate(s.entrada, ({ value }) => {
      return value() !== '' && value() < this.hoy
        ? { kind: 'pasada', message: 'La llegada no puede ser antes de hoy' }
        : null;
    });
    required(s.salida, { message: 'Elija la fecha de salida' });
    validate(s.salida, ({ value, valueOf }) => {
      return value() !== '' && valueOf(s.entrada) !== '' && value() <= valueOf(s.entrada)
        ? { kind: 'orden', message: 'Debe ser después de la llegada' }
        : null;
    });
    required(s.huespedes, { message: 'Indique los huéspedes' });
    min(s.huespedes, 1, { message: 'Al menos 1 huésped' });
    max(s.huespedes, MAX_HUESPEDES, { message: `Máximo ${MAX_HUESPEDES} huéspedes` });
  }, {
    submission: {
      action: async () => {
        this.buscar();
      }
    }
  });

  readonly minimoSalida = computed(() => {
    const entrada = this.aFecha(this.objBusqueda().entrada);
    return entrada === null ? this.minimo : new Date(entrada.getFullYear(), entrada.getMonth(), entrada.getDate() + 1);
  });

  readonly noches = computed(() => {
    const busqueda = this.busqueda();
    if (busqueda === null) {
      return 0;
    }
    const entrada = new Date(`${busqueda.entrada}T00:00:00`).getTime();
    const salida = new Date(`${busqueda.salida}T00:00:00`).getTime();
    return Math.round((salida - entrada) / 86400000);
  });

  //Los datos del tipo salen de la lista pública; la disponibilidad, de la búsqueda por fechas
  readonly tipo = computed<TipoPublicoModel | null>(() => this.srvSitio.tipos.hasValue()
    ? this.srvSitio.tipos.value().data.find((t) => t.id === this.tipoId()) ?? null
    : null);

  readonly libres = computed<number | null>(() => {
    if (this.busqueda() === null || !this.srvSitio.disponibles.hasValue()) {
      return null;
    }
    return this.srvSitio.disponibles.value().data.find((t) => t.id === this.tipoId())?.libres ?? 0;
  });

  readonly buscando = computed(() => this.busqueda() !== null && this.srvSitio.disponibles.isLoading());

  readonly fotos = computed(() => this.srvSitio.fotosTipo.hasValue() ? this.srvSitio.fotosTipo.value().data : []);

  readonly cargando = computed(() => this.srvSitio.tipos.isLoading() && this.tipo() === null);

  readonly portada = computed(() => this.srvFoto.url(this.tipo()?.foto_url || FOTO_PORTADA));

  ngOnInit(): void {
    this.tipoId.set(Number(this.route.snapshot.paramMap.get('id')));
    this.srvSitio.tipos.reload();
    this.srvSitio.verTipo(this.tipoId());
    this.srvSitio.fotosTipo.reload();
    const parametros = this.route.snapshot.queryParamMap;
    const entrada = parametros.get('entrada') ?? '';
    const salida = parametros.get('salida') ?? '';
    const huespedes = Number(parametros.get('huespedes') ?? 0);
    if (entrada !== '' && salida !== '' && huespedes > 0) {
      this.objBusqueda.set({ entrada, salida, huespedes });
      this.aplicarBusqueda({ entrada, salida, huespedes });
    } else {
      this.srvSitio.buscar(null);
    }
    window.scrollTo({ top: 0 });
  }

  urlFoto(ruta: string): string {
    return this.srvFoto.url(ruta);
  }

  mover(direccion: number): void {
    const el = this.carrusel()?.nativeElement;
    el?.scrollBy({ left: direccion * el.clientWidth * 0.8, behavior: 'smooth' });
  }

  buscar(): void {
    const busqueda = { ...this.objBusqueda(), huespedes: Number(this.objBusqueda().huespedes) };
    this.aplicarBusqueda(busqueda);
    this.router.navigate([], { relativeTo: this.route, queryParams: busqueda, replaceUrl: true });
  }

  aFecha(texto: string): Date | null {
    return texto === '' ? null : new Date(`${texto}T00:00:00`);
  }

  cambiarFecha(campo: 'entrada' | 'salida', fecha: Date | null): void {
    const texto = fecha ? fechaTexto(fecha) : '';
    this.objBusqueda.update((busqueda) => {
      const cambio = { ...busqueda, [campo]: texto };
      if (campo === 'entrada' && cambio.salida !== '' && cambio.salida <= texto) {
        cambio.salida = '';
      }
      return cambio;
    });
  }

  reservar(tipo: TipoPublicoModel): void {
    const busqueda = this.busqueda();
    if (busqueda === null) {
      document.getElementById('fechas')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!this.puedeReservar()) {
      return;
    }
    this.dialog.open<FrmReservarHospedaje, unknown, boolean | undefined>(FrmReservarHospedaje, {
      width: '92vw',
      maxWidth: '30rem',
      panelClass: 'dialogo-hotel',
      autoFocus: false,
      data: { tipo, busqueda },
    }).afterClosed().subscribe((confirmada) => {
      if (confirmada !== true) {
        return;
      }
      this.srvSitio.reservarHospedaje({
        tipo_habitacion_id: tipo.id,
        fecha_entrada: busqueda.entrada,
        fecha_salida: busqueda.salida,
        huespedes: busqueda.huespedes,
      }).subscribe({
        next: (respuesta) => {
          this.srvSitio.disponibles.reload();
          this.avisarReserva(respuesta?.data?.codigo);
        },
        error: (error: HttpErrorResponse) => this.avisar('error', this.mensajeError(error, 'No se pudo registrar la reserva')),
      });
    });
  }

  private aplicarBusqueda(busqueda: BusquedaHospedaje): void {
    this.busqueda.set(busqueda);
    this.srvSitio.buscar(busqueda);
  }

  private puedeReservar(): boolean {
    if (!this.srvAuth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { volver: this.router.url } });
      return false;
    }
    if (Number(this.srvAuth.userActualS().rol_id) !== Roles.Cliente) {
      this.avisar('info', 'Las reservas del personal se registran desde el sistema administrativo.');
      return false;
    }
    return true;
  }

  private avisarReserva(codigo: string | undefined): void {
    this.dialog.open(DialogoGeneral, {
      width: '90vw',
      maxWidth: '24rem',
      data: {
        icono: 'check',
        texto: `Reserva ${codigo ?? ''} registrada.\nQueda pendiente hasta que recepción la confirme. Puede verla en Mis reservas.`,
        textoAceptar: ' Ver mis reservas ',
        textoCancelar: ' Seguir aquí ',
      },
    }).afterClosed().subscribe((ver) => {
      if (ver === true) {
        this.router.navigate(['/mis-reservas']);
      }
    });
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
