import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { form, FormField, FormRoot, max, min, required } from '@angular/forms/signals';
import { TourPublicoModel } from '../../../shared/models/sitio-model';
import { DuracionPipe } from '../../../shared/helpers/pipes/duracion-pipe';
import { FechaPipe } from '../../../shared/helpers/pipes/fecha-pipe';

@Component({
  imports: [MatDialogModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule,
    FormRoot, FormField, CurrencyPipe, FechaPipe, DuracionPipe],
  selector: 'app-frm-reservar-tour',
  styleUrl: './frm-reservar-tour.css',
  templateUrl: './frm-reservar-tour.html',
})
export class FrmReservarTour {
  readonly dialogRef = inject(MatDialogRef<FrmReservarTour, number | false | undefined>);
  readonly tour = inject<TourPublicoModel>(MAT_DIALOG_DATA);

  readonly inicio = new Date(this.tour.fecha_hora_inicio.replace(' ', 'T'));

  objReserva = signal<{ personas: number }>({ personas: 1 });

  readonly total = computed(() => {
    const personas = Number(this.objReserva().personas);
    return Number.isInteger(personas) && personas > 0 ? personas * Number(this.tour.precio_persona) : 0;
  });

  frmReserva = form(this.objReserva, (s) => {
    required(s.personas, { message: 'Indique cuántas personas van' });
    min(s.personas, 1, { message: 'Debe ser al menos 1 persona' });
    max(s.personas, this.tour.disponibles, { message: `Solo quedan ${this.tour.disponibles} espacios` });
  }, {
    submission: {
      action: async () => {
        this.dialogRef.close(Number(this.objReserva().personas));
      }
    }
  });
}
