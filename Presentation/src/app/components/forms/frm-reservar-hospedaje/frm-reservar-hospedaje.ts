import { Component, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { BusquedaHospedaje, TipoPublicoModel } from '../../../shared/models/sitio-model';
import { FechaPipe } from '../../../shared/helpers/pipes/fecha-pipe';
import { HorarioService } from '../../../shared/services/horario-service';

interface ReservarHospedajeData {
  tipo: TipoPublicoModel;
  busqueda: BusquedaHospedaje;
}

@Component({
  imports: [MatDialogModule, MatIconModule, MatButtonModule, CurrencyPipe, FechaPipe],
  selector: 'app-frm-reservar-hospedaje',
  styleUrl: './frm-reservar-hospedaje.css',
  templateUrl: './frm-reservar-hospedaje.html',
})
export class FrmReservarHospedaje {
  readonly data = inject<ReservarHospedajeData>(MAT_DIALOG_DATA);
  readonly srvHorario = inject(HorarioService);

  readonly entrada = new Date(`${this.data.busqueda.entrada}T00:00:00`);
  readonly salida = new Date(`${this.data.busqueda.salida}T00:00:00`);
  readonly noches = Math.round((this.salida.getTime() - this.entrada.getTime()) / 86400000);
  readonly total = this.noches * Number(this.data.tipo.precio_noche);
}
