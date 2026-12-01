import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { switchMap } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { form, FormField, FormRoot, pattern, required, validate } from '@angular/forms/signals';
import { RegistroCliente } from '../../../shared/models/sitio-model';
import { SitioService } from '../../../shared/services/sitio-service';
import { AuthService } from '../../../shared/services/auth-service';

type RegistroForm = RegistroCliente & { confirmacion: string };

@Component({
  imports: [MatDialogModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule,
    MatProgressSpinnerModule, FormRoot, FormField],
  selector: 'app-frm-registro',
  styleUrl: './frm-registro.css',
  templateUrl: './frm-registro.html',
})
export class FrmRegistro {
  readonly dialogRef = inject(MatDialogRef<FrmRegistro, boolean | undefined>);
  private readonly srvSitio = inject(SitioService);
  private readonly srvAuth = inject(AuthService);

  verClave = signal(false);
  guardando = signal(false);
  mensajeError = signal('');

  objRegistro = signal<RegistroForm>({
    nombre: '', apellidos: '', identificacion: '', email: '', telefono: '',
    username: '', password: '', confirmacion: '',
  });

  frmRegistro = form(this.objRegistro, (s) => {
    required(s.nombre, { message: 'El nombre es requerido' });
    pattern(s.nombre, /^[A-Za-zÑñÁÉÍÓÚáéíóúÜü ]{2,80}$/, { message: 'Solo letras y espacios (2 a 80)' });
    required(s.apellidos, { message: 'Los apellidos son requeridos' });
    pattern(s.apellidos, /^[A-Za-zÑñÁÉÍÓÚáéíóúÜü ]{2,120}$/, { message: 'Solo letras y espacios (2 a 120)' });
    required(s.identificacion, { message: 'La cédula o pasaporte es requerida' });
    pattern(s.identificacion, /^[A-Za-z0-9-]{5,20}$/, { message: 'Entre 5 y 20 letras, números o guiones' });
    required(s.email, { message: 'El correo es requerido' });
    pattern(s.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'El correo no tiene un formato válido' });
    pattern(s.telefono, /^([2-8][0-9]{3}-[0-9]{4})?$/, { message: 'Formato ####-####' });
    required(s.username, { message: 'El usuario es requerido' });
    pattern(s.username, /^[a-z0-9]{8,16}$/, { message: 'Entre 8 y 16 minúsculas o números' });
    required(s.password, { message: 'La contraseña es requerida' });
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
        this.registrar();
      }
    }
  });

  alternarVer(): void {
    this.verClave.update((actual) => !actual);
  }

  private registrar(): void {
    const formulario = this.objRegistro();
    const datos: RegistroCliente = {
      nombre: formulario.nombre.trim(),
      apellidos: formulario.apellidos.trim(),
      identificacion: formulario.identificacion.trim(),
      email: formulario.email.trim(),
      telefono: formulario.telefono.trim(),
      username: formulario.username.trim(),
      password: formulario.password,
    };
    this.guardando.set(true);
    this.mensajeError.set('');
    this.srvSitio.registrar(datos).pipe(
      switchMap(() => this.srvAuth.login({ username: datos.username, password: datos.password }))
    ).subscribe({
      next: (resultado) => {
        this.guardando.set(false);
        if (resultado === true) {
          this.dialogRef.close(true);
        } else {
          this.mensajeError.set('Su cuenta se creó, pero no se pudo iniciar sesión. Inicie sesión con su usuario.');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.guardando.set(false);
        const errores = error.error?.errors;
        this.mensajeError.set(typeof error.error?.error === 'string'
          ? error.error.error
          : errores ? Object.values(errores).join('\n') : 'No se pudo crear la cuenta');
      },
    });
  }
}
