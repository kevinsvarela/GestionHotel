import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { form, FormField, FormRoot, pattern, required, validate } from '@angular/forms/signals';

export type CambioClave = {
  actual: string;
  nueva: string;
  confirmacion: string;
};

@Component({
  imports: [MatDialogModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, FormRoot, FormField],
  selector: 'app-frm-cambiar-clave',
  styleUrl: './frm-cambiar-clave.css',
  templateUrl: './frm-cambiar-clave.html',
})
export class FrmCambiarClave {
  readonly dialogRef = inject(MatDialogRef<FrmCambiarClave, CambioClave | false | undefined>);

  verClave = signal(false);

  objClave = signal<CambioClave>({ actual: '', nueva: '', confirmacion: '' });

  frmClave = form(this.objClave, (s) => {
    required(s.actual, { message: 'La contraseña actual es requerida' });
    required(s.nueva, { message: 'La contraseña nueva es requerida' });
    pattern(s.nueva, /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[#$@*])[\s\S]{8,64}$/, {
      message: 'Debe tener 8-64 caracteres, mayúscula, minúscula, número y #, $, @ o *.',
    });
    validate(s.nueva, ({ value, valueOf }) => {
      return value() !== '' && value() === valueOf(s.actual)
        ? { kind: 'igual', message: 'Debe ser distinta a la contraseña actual' }
        : null;
    });
    required(s.confirmacion, { message: 'Repita la contraseña nueva' });
    validate(s.confirmacion, ({ value, valueOf }) => {
      return value() !== '' && value() !== valueOf(s.nueva)
        ? { kind: 'distinta', message: 'Las contraseñas no coinciden' }
        : null;
    });
  }, {
    submission: {
      action: async () => {
        this.dialogRef.close(this.objClave());
      }
    }
  });

  alternarVer(): void {
    this.verClave.update((actual) => !actual);
  }
}
