import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

interface ComoLlegarData {
  tour: string;
  fecha_hora_inicio: string;
  punto_encuentro: string;
  latitud: number | null;
  longitud: number | null;
}

interface Ubicacion {
  latitud: number;
  longitud: number;
  precision: number;
}

function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const radio = 6371;
  const aRadianes = (grados: number) => grados * Math.PI / 180;
  const dLat = aRadianes(lat2 - lat1);
  const dLon = aRadianes(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(aRadianes(lat1)) * Math.cos(aRadianes(lat2)) * Math.sin(dLon / 2) ** 2;
  return radio * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Component({
  imports: [MatDialogModule, MatIconModule, MatButtonModule, MatProgressSpinnerModule, DatePipe, DecimalPipe],
  selector: 'app-frm-como-llegar',
  styleUrl: './frm-como-llegar.css',
  templateUrl: './frm-como-llegar.html',
})
export class FrmComoLlegar implements OnInit {
  readonly dialogRef = inject(MatDialogRef<FrmComoLlegar>);
  readonly data = inject<ComoLlegarData>(MAT_DIALOG_DATA);

  readonly tieneCoordenadas = this.data.latitud !== null && this.data.longitud !== null
    && !isNaN(Number(this.data.latitud)) && !isNaN(Number(this.data.longitud));

  buscando = signal(true);
  ubicacion = signal<Ubicacion | null>(null);
  distancia = signal<number | null>(null);
  error = signal('');

  async ngOnInit(): Promise<void> {
    await this.ubicar();
  }

  async ubicar(): Promise<void> {
    this.buscando.set(true);
    this.error.set('');
    try {
      if (Capacitor.isNativePlatform()) {
        const permiso = await Geolocation.requestPermissions();
        if (permiso.location !== 'granted') {
          throw new Error('permiso');
        }
      }
      const posicion = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
      const ubicacion = {
        latitud: posicion.coords.latitude,
        longitud: posicion.coords.longitude,
        precision: posicion.coords.accuracy,
      };
      this.ubicacion.set(ubicacion);
      if (this.tieneCoordenadas) {
        this.distancia.set(distanciaKm(ubicacion.latitud, ubicacion.longitud, Number(this.data.latitud), Number(this.data.longitud)));
      }
    } catch (excepcion) {
      this.error.set(excepcion instanceof Error && excepcion.message === 'permiso'
        ? 'No se dio permiso para usar la ubicación del dispositivo.'
        : 'No se pudo obtener la ubicación. Revise que el GPS esté encendido.');
    } finally {
      this.buscando.set(false);
    }
  }

  private destino(): string {
    return this.tieneCoordenadas
      ? `${this.data.latitud},${this.data.longitud}`
      : encodeURIComponent(`${this.data.punto_encuentro}, Limón, Costa Rica`);
  }

  abrirRuta(): void {
    const ubicacion = this.ubicacion();
    const origen = ubicacion ? `&origin=${ubicacion.latitud},${ubicacion.longitud}` : '';
    window.open(`https://www.google.com/maps/dir/?api=1${origen}&destination=${this.destino()}&travelmode=driving`, '_blank');
  }

  aFecha(valor: string): Date {
    return new Date(valor.replace(' ', 'T'));
  }
}
