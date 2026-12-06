import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { form, FormField, FormRoot, max, min, required, validate } from '@angular/forms/signals';
import { SitioService } from '../../shared/services/sitio-service';
import { FotoService } from '../../shared/services/foto-service';
import { AuthService } from '../../shared/services/auth-service';
import { Roles } from '../../shared/models/roles';
import { BusquedaHospedaje, TipoPublicoModel, TourPublicoModel } from '../../shared/models/sitio-model';
import { DuracionPipe } from '../../shared/helpers/pipes/duracion-pipe';
import { FechaPipe } from '../../shared/helpers/pipes/fecha-pipe';
import { FrmReservarHospedaje } from '../forms/frm-reservar-hospedaje/frm-reservar-hospedaje';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';

const FOTOS = ['resources/Beach.jpg', 'resources/Cascade.jpg', 'resources/Nature.jpg', 'resources/Bird.jpeg'];
const MAX_HUESPEDES = 10;

interface TourAgrupado {
  tour: TourPublicoModel;
  salidas: TourPublicoModel[];
}

function fechaTexto(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

@Component({
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatProgressSpinnerModule, MatDatepickerModule, MatSelectModule, FormRoot, FormField, CurrencyPipe, DuracionPipe, FechaPipe],
  selector: 'app-portada-component',
  styleUrl: './portada-component.css',
  templateUrl: './portada-component.html',
})
export class PortadaComponent implements OnInit {
  readonly srvSitio = inject(SitioService);
  private readonly srvAuth = inject(AuthService);
  private readonly srvFoto = inject(FotoService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);

  readonly hoy = fechaTexto(new Date());
  readonly minimo = new Date(`${this.hoy}T00:00:00`);
  readonly busqueda = signal<BusquedaHospedaje | null>(null);
  readonly limiteTours = signal(6);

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

  readonly habitaciones = computed<TipoPublicoModel[]>(() => {
    const recurso = this.busqueda() === null ? this.srvSitio.tipos : this.srvSitio.disponibles;
    return recurso.hasValue() ? recurso.value().data : [];
  });

  readonly cargandoHabitaciones = computed(() => this.busqueda() === null
    ? this.srvSitio.tipos.isLoading()
    : this.srvSitio.disponibles.isLoading());

  readonly errorBusqueda = computed(() => {
    const recurso = this.busqueda() === null ? this.srvSitio.tipos : this.srvSitio.disponibles;
    const error = recurso.error() as HttpErrorResponse | undefined;
    if (!error) {
      return '';
    }
    return typeof error.error?.error === 'string' ? error.error.error : 'No se pudieron cargar las habitaciones. Intente de nuevo en un momento.';
  });

  private readonly todosLosTours = computed<TourPublicoModel[]>(() =>
    this.srvSitio.tours.hasValue() ? this.srvSitio.tours.value().data : []);

  readonly filtroIdioma = signal('');
  readonly filtroFecha = signal('');

  //Idiomas que ofrecen los guías de las salidas disponibles
  readonly opcionesIdioma = computed(() => {
    const idiomas = new Set<string>();
    this.todosLosTours().forEach((salida) =>
      (salida.idiomas ?? '').split(', ').filter((idioma) => idioma !== '').forEach((idioma) => idiomas.add(idioma)));
    return [...idiomas].sort((a, b) => a.localeCompare(b));
  });

  readonly hayFiltroTours = computed(() => this.filtroIdioma() !== '' || this.filtroFecha() !== '');

  //Una tarjeta por tour con sus salidas (ya vienen ordenadas por fecha)
  private readonly toursAgrupados = computed<TourAgrupado[]>(() => {
    const grupos = new Map<number, TourAgrupado>();
    this.todosLosTours()
      .filter((salida) =>
        (this.filtroIdioma() === '' || (salida.idiomas ?? '').split(', ').includes(this.filtroIdioma()))
        && (this.filtroFecha() === '' || salida.fecha_hora_inicio.slice(0, 10) === this.filtroFecha()))
      .forEach((salida) => {
        const grupo = grupos.get(salida.tour_id);
        if (grupo) {
          grupo.salidas.push(salida);
        } else {
          grupos.set(salida.tour_id, { tour: salida, salidas: [salida] });
        }
      });
    return [...grupos.values()];
  });

  readonly tours = computed(() => this.toursAgrupados().slice(0, this.limiteTours()));

  readonly hayMasTours = computed(() => this.toursAgrupados().length > this.limiteTours());

  ngOnInit(): void {
    this.srvSitio.tipos.reload();
    this.srvSitio.tours.reload();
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
  }

  buscar(): void {
    const busqueda = { ...this.objBusqueda(), huespedes: Number(this.objBusqueda().huespedes) };
    this.aplicarBusqueda(busqueda);
    this.router.navigate([], { relativeTo: this.route, queryParams: busqueda, replaceUrl: true });
    setTimeout(() => this.desplazar('habitaciones'), 100);
  }

  limpiarBusqueda(): void {
    this.busqueda.set(null);
    this.srvSitio.buscar(null);
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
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

  cambiarFiltroIdioma(idioma: string): void {
    this.filtroIdioma.set(idioma);
    this.limiteTours.set(6);
  }

  cambiarFiltroFecha(fecha: Date | null): void {
    this.filtroFecha.set(fecha ? fechaTexto(fecha) : '');
    this.limiteTours.set(6);
  }

  limpiarFiltroTours(): void {
    this.cambiarFiltroIdioma('');
    this.cambiarFiltroFecha(null);
  }

  verTour(tourId: number): void {
    this.router.navigate(['/tour', tourId]);
  }

  verMasTours(): void {
    this.limiteTours.update((limite) => limite + 6);
  }

  foto(url: string | null, indice: number): string {
    return this.srvFoto.url(url && url !== '' ? url : FOTOS[indice % FOTOS.length]);
  }

  verHabitacion(tipo: TipoPublicoModel): void {
    this.router.navigate(['/habitaciones', tipo.id], { queryParams: this.busqueda() ?? {} });
  }

  reservarHabitacion(tipo: TipoPublicoModel): void {
    const busqueda = this.busqueda();
    if (busqueda === null) {
      //El diálogo bloquea el scroll de la página: se sube al buscador cuando se cierra
      this.avisar('event', 'Elija primero las fechas y la cantidad de huéspedes en el buscador para ver si hay habitaciones libres.')
        .afterClosed().subscribe(() => setTimeout(() => this.desplazar('buscador'), 50));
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

  desplazar(seccion: string): void {
    document.getElementById(seccion)?.scrollIntoView({ behavior: 'smooth' });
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

  private avisar(icono: string, texto: string) {
    return this.dialog.open(DialogoGeneral, {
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
