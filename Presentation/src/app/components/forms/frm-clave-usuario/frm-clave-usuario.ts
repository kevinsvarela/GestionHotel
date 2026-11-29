import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { form, FormField, FormRoot, pattern, required, validate } from '@angular/forms/signals';
import { UsuarioModel } from '../../../shared/models/usuario-model';

type ClaveForm = {
  password: string;
  confirmacion: string;
};

@Component({
  imports: [MatDialogModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, FormRoot, FormField],
  selector: 'app-frm-clave-usuario',
  styleUrl: './frm-clave-usuario.css',
  templateUrl: './frm-clave-usuario.html',
})
export class FrmClaveUsuario {
  readonly dialogRef = inject(MatDialogRef<FrmClaveUsuario, string | false | undefined>);
  readonly usuario = inject<UsuarioModel>(MAT_DIALOG_DATA);

  verClave = signal(false);

  objClave = signal<ClaveForm>({ password: '', confirmacion: '' });

  frmClave = form(this.objClave, (s) => {
    required(s.password, { message: 'La contraseña nueva es requerida' });
    pattern(s.password, /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[#$@*])[\s\S]{8,64}$/, {
      message: 'Debe tener 8-64 caracteres, mayúscula, minúscula, número y #, $, @ o *.',
    });
    required(s.confirmacion, { message: 'Repita la contraseña' });
    validate(s.confirmacion, ({ value, valueOf }) => {
      return value() !== '' && value() !== valueOf(s.password)
        ? { kind: 'distinta', message: 'Las contraseñas no coinciden' }
        : null;
    });
  }, {
    submission: {
      action: async () => {
        this.dialogRef.close(this.objClave().password);
      }
    }
  });

  alternarVer(): void {
    this.verClave.update((actual) => !actual);
  }
}
