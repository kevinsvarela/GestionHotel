import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { form, FormField, FormRoot, maxLength, minLength, pattern, required, validate } from '@angular/forms/signals';
import { ImageCroppedEvent, ImageCropperComponent, ImageTransform } from 'ngx-image-cropper';
import { PerfilInput } from '../../shared/models/perfil-model';
import { PerfilService } from '../../shared/services/perfil-service';
import { FotoService } from '../../shared/services/foto-service';
import { AuthService } from '../../shared/services/auth-service';
import { CambioClave } from '../forms/frm-cambiar-clave/frm-cambiar-clave';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';

@Component({
  imports: [MatDialogModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, MatTooltipModule,
    FormRoot, FormField, ImageCropperComponent],
  selector: 'app-perfil-component',
  styleUrl: './perfil-component.css',
  templateUrl: './perfil-component.html',
})
export class PerfilComponent implements OnInit {
  private readonly srvFoto = inject(FotoService);
  private readonly srvAuth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  readonly srvPerfil = inject(PerfilService);

  cargando = signal(true);
  guardando = signal(false);
  subiendo = signal(false);
  mensaje = signal('');
  esError = signal(false);

  //Recorte de la foto: se hace en la misma página, sin ventanas
  eventoFoto = signal<Event | null>(null);
  recorte = signal<Blob | null>(null);
  errorFoto = signal('');
  zoom = signal(1);
  transformacion = signal<ImageTransform>({ scale: 1 });

  readonly fotoUrl = computed(() => {
    const ruta = this.srvPerfil.perfil()?.foto_url;
    return ruta ? this.srvFoto.url(ruta) : '';
  });

  identificacion = signal('');
  verClave = signal(false);
  cambiandoClave = signal(false);
  objPerfil = signal<PerfilInput>({ nombre: '', apellidos: '', username: '', email: '', telefono: '' });

  frmPerfil = form(this.objPerfil, (s) => {
    required(s.nombre, { message: 'El nombre es requerido' });
    minLength(s.nombre, 2, { message: 'El nombre debe tener al menos 2 caracteres' });
    maxLength(s.nombre, 80, { message: 'El nombre no puede superar 80 caracteres' });
    pattern(s.nombre, /^[A-Za-zÑñÁÉÍÓÚáéíóúÜü ]{2,80}$/, { message: 'El nombre solo puede tener letras y espacios' });

    required(s.apellidos, { message: 'Los apellidos son requeridos' });
    minLength(s.apellidos, 2, { message: 'Los apellidos deben tener al menos 2 caracteres' });
    maxLength(s.apellidos, 120, { message: 'Los apellidos no pueden superar 120 caracteres' });
    pattern(s.apellidos, /^[A-Za-zÑñÁÉÍÓÚáéíóúÜü ]{2,120}$/, { message: 'Los apellidos solo pueden tener letras y espacios' });

    required(s.username, { message: 'El nombre de usuario es requerido' });
    pattern(s.username, /^[a-z0-9]{8,16}$/, { message: 'Entre 8 y 16 caracteres, solo minúsculas y números' });

    required(s.email, { message: 'El correo es requerido' });
    maxLength(s.email, 150, { message: 'El correo no puede superar 150 caracteres' });
    pattern(s.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'El correo no tiene un formato válido' });

    pattern(s.telefono, /^[2-8][0-9]{3}-[0-9]{4}$/, {
      message: 'El teléfono debe tener el formato ####-####',
      when: (context) => context.value() !== '',
    });
  }, {
    submission: {
      action: async () => this.confirmar('¿Desea guardar los cambios en sus datos?', 'Guardar', () => this.guardar()),
    }
  });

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
      action: async () => this.confirmar('¿Desea cambiar su contraseña?', 'Cambiar', () => this.guardarClave()),
    }
  });

  private guardarClave(): void {
    const clave = this.objClave();
    this.cambiandoClave.set(true);
    this.srvAuth.cambiarClave(clave.actual, clave.nueva).subscribe({
      next: () => {
        this.cambiandoClave.set(false);
        this.objClave.set({ actual: '', nueva: '', confirmacion: '' });
        this.frmClave().reset();
        this.avisar('Contraseña actualizada', false);
      },
      error: (error: HttpErrorResponse) => {
        this.cambiandoClave.set(false);
        this.avisar(this.textoError(error, 'No se pudo cambiar la contraseña'), true);
      },
    });
  }

  alternarVerClave(): void {
    this.verClave.update((actual) => !actual);
  }

  ngOnInit(): void {
    this.srvPerfil.cargar().subscribe({
      next: (respuesta) => {
        const perfil = respuesta.data;
        this.identificacion.set(perfil.identificacion ?? '');
        this.objPerfil.set({
          nombre: perfil.nombre,
          apellidos: perfil.apellidos,
          username: perfil.username,
          email: perfil.email,
          telefono: perfil.telefono ?? '',
        });
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.avisar('No se pudo cargar su perfil', true);
      },
    });
  }

  private confirmar(texto: string, textoAceptar: string, accion: () => void): void {
    this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '22rem',
      data: { icono: 'help', texto, textoAceptar: ` ${textoAceptar} `, textoCancelar: ' Cancelar ' },
    }).afterClosed().subscribe((confirmado) => {
      if (confirmado === true) {
        accion();
      }
    });
  }

  private guardar(): void {
    const datos = this.objPerfil();
    this.guardando.set(true);
    this.srvPerfil.guardar({
      nombre: datos.nombre.trim(),
      apellidos: datos.apellidos.trim(),
      username: datos.username.trim(),
      email: datos.email.trim().toLowerCase(),
      telefono: datos.telefono.trim(),
    }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.avisar('Sus datos se guardaron correctamente', false);
      },
      error: (error: HttpErrorResponse) => {
        this.guardando.set(false);
        this.avisar(this.textoError(error, 'No se pudo guardar su perfil'), true);
      },
    });
  }

  elegirFoto(evento: Event): void {
    const archivo = (evento.target as HTMLInputElement).files?.[0];
    this.recorte.set(null);
    this.zoom.set(1);
    this.transformacion.set({ scale: 1 });
    if (!archivo) {
      return;
    }
    const mensaje = this.srvFoto.validar(archivo);
    if (mensaje !== '') {
      this.eventoFoto.set(null);
      this.errorFoto.set(mensaje);
      return;
    }
    this.errorFoto.set('');
    this.eventoFoto.set(evento);
  }

  cambiarZoom(valor: number): void {
    this.zoom.set(valor);
    this.transformacion.set({ scale: valor });
  }

  recortada(evento: ImageCroppedEvent): void {
    this.recorte.set(evento.blob ?? null);
  }

  falloImagen(): void {
    this.eventoFoto.set(null);
    this.errorFoto.set('No se pudo leer la imagen, pruebe con otra foto');
  }

  cancelarFoto(): void {
    this.eventoFoto.set(null);
    this.recorte.set(null);
    this.errorFoto.set('');
  }

  guardarFoto(): void {
    const foto = this.recorte();
    if (!foto) {
      return;
    }
    this.subiendo.set(true);
    this.srvPerfil.subirFoto(foto).subscribe({
      next: () => {
        this.subiendo.set(false);
        this.cancelarFoto();
        this.avisar('Foto de perfil actualizada', false);
      },
      error: (error: HttpErrorResponse) => {
        this.subiendo.set(false);
        this.avisar(this.textoError(error, 'No se pudo guardar la foto'), true);
      },
    });
  }

  quitarFoto(): void {
    this.srvPerfil.quitarFoto().subscribe({
      next: () => this.avisar('Foto de perfil eliminada', false),
      error: (error: HttpErrorResponse) => this.avisar(this.textoError(error, 'No se pudo quitar la foto'), true),
    });
  }


  private avisar(texto: string, error: boolean): void {
    this.mensaje.set(texto);
    this.esError.set(error);
  }

  private textoError(error: HttpErrorResponse, porDefecto: string): string {
    const cuerpo = error.error;
    if (typeof cuerpo?.error === 'string') {
      return cuerpo.error;
    }
    const errores = cuerpo?.errors;
    if (errores && typeof errores === 'object') {
      return Object.values(errores).join('\n');
    }
    return porDefecto;
  }
}
