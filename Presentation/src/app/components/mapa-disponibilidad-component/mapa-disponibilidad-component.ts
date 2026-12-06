import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MapaService } from '../../shared/services/mapa-service';
import { MapaHabitacion, MapaReserva } from '../../shared/models/mapa-model';

const DIAS_VISIBLES = 14;
const DIAS_SEMANA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const ESTADOS_RESERVA: Record<string, string> = {
  PENDIENTE: 'Pendiente', CONFIRMADA: 'Confirmada', EN_CURSO: 'En curso',
};

type EstadoCelda = 'libre' | 'ocupada' | 'mantenimiento' | 'fuera';

interface Celda {
  estado: EstadoCelda;
  texto: string;
}

interface Dia {
  iso: string;
  numero: string;
  semana: string;
  mes: string;
  hoy: boolean;
}

interface FilaMapa {
  habitacion: MapaHabitacion;
  celdas: Celda[];
}

function aIso(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function sumarDias(iso: string, cantidad: number): string {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return aIso(new Date(anio, mes - 1, dia + cantidad));
}

function fechaTexto(iso: string): string {
  const [anio, mes, dia] = iso.substring(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

@Component({
  imports: [MatFormFieldModule, MatSelectModule, MatIconModule, MatTooltipModule, MatProgressSpinnerModule],
  selector: 'app-mapa-disponibilidad-component',
  styleUrl: './mapa-disponibilidad-component.css',
  templateUrl: './mapa-disponibilidad-component.html',
})
export class MapaDisponibilidadComponent {
  readonly srvMapa = inject(MapaService);

  readonly hoy = aIso(new Date());
  inicio = signal(this.hoy);

  readonly dias = computed<Dia[]>(() => {
    const inicio = this.inicio();
    return Array.from({ length: DIAS_VISIBLES }, (_, i) => {
      const iso = sumarDias(inicio, i);
      const [anio, mes, dia] = iso.split('-').map(Number);
      const fecha = new Date(anio, mes - 1, dia);
      return {
        iso,
        numero: String(dia),
        semana: DIAS_SEMANA[fecha.getDay()],
        mes: fecha.toLocaleDateString('es-CR', { month: 'short' }).replace('.', ''),
        hoy: iso === this.hoy,
      };
    });
  });

  //Filtros por tipo de habitación y por piso ('' = todos)
  filtroTipo = signal('');
  filtroPiso = signal('');

  readonly tipos = computed(() => this.unicos(
    (this.srvMapa.mapa.value()?.data.habitaciones ?? []).map((h) => h.tipo)));

  readonly pisos = computed(() => this.unicos(
    (this.srvMapa.mapa.value()?.data.habitaciones ?? []).map((h) => String(h.piso))));

  private unicos(valores: string[]): string[] {
    return [...new Set(valores)].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }

  readonly titulo = computed(() => {
    const dias = this.dias();
    return `${fechaTexto(dias[0].iso)} al ${fechaTexto(dias[dias.length - 1].iso)}`;
  });

  readonly filas = computed<FilaMapa[]>(() => {
    const datos = this.srvMapa.mapa.value()?.data;
    if (datos === undefined) {
      return [];
    }
    const dias = this.dias();
    const reservasPorHabitacion = new Map<number, MapaReserva[]>();
    for (const reserva of datos.reservas) {
      const lista = reservasPorHabitacion.get(Number(reserva.habitacion_id)) ?? [];
      lista.push(reserva);
      reservasPorHabitacion.set(Number(reserva.habitacion_id), lista);
    }

    const tipo = this.filtroTipo();
    const piso = this.filtroPiso();
    const visibles = datos.habitaciones.filter((h) =>
      (tipo === '' || h.tipo === tipo) && (piso === '' || String(h.piso) === piso));

    return visibles.map((habitacion) => {
      const reservas = reservasPorHabitacion.get(Number(habitacion.id)) ?? [];
      const celdas = dias.map((dia): Celda => {
        if (habitacion.estado === 'MANTENIMIENTO') {
          return { estado: 'mantenimiento', texto: `Hab. ${habitacion.numero}: en mantenimiento` };
        }
        if (habitacion.estado === 'FUERA_SERVICIO') {
          return { estado: 'fuera', texto: `Hab. ${habitacion.numero}: fuera de servicio` };
        }
        //La noche del día de salida ya queda libre
        const reserva = reservas.find((r) => r.fecha_entrada <= dia.iso && r.fecha_salida > dia.iso);
        if (reserva !== undefined) {
          return {
            estado: 'ocupada',
            texto: `${reserva.codigo} · ${reserva.cliente}\n${ESTADOS_RESERVA[reserva.estado] ?? reserva.estado}\n`
              + `${fechaTexto(reserva.fecha_entrada)} al ${fechaTexto(reserva.fecha_salida)}`,
          };
        }
        return { estado: 'libre', texto: `Hab. ${habitacion.numero}: libre` };
      });
      return { habitacion, celdas };
    });
  });

  constructor() {
    effect(() => {
      const dias = this.dias();
      this.srvMapa.consultar(dias[0].iso, dias[dias.length - 1].iso);
    });
  }

  mover(cantidad: number): void {
    this.inicio.set(sumarDias(this.inicio(), cantidad));
  }

  irAHoy(): void {
    this.inicio.set(this.hoy);
  }

  readonly leyenda: { clase: EstadoCelda; texto: string }[] = [
    { clase: 'libre', texto: 'Libre' },
    { clase: 'ocupada', texto: 'Ocupada' },
    { clase: 'mantenimiento', texto: 'Mantenimiento' },
    { clase: 'fuera', texto: 'Fuera de servicio' },
  ];

  readonly DIAS_VISIBLES = DIAS_VISIBLES;
}
