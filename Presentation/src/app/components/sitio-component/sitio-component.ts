import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { filter, take } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService } from '../../shared/services/auth-service';
import { HorarioService } from '../../shared/services/horario-service';
import { Roles } from '../../shared/models/roles';
import { FrmRegistro } from '../forms/frm-registro/frm-registro';
import { CambioClave, FrmCambiarClave } from '../forms/frm-cambiar-clave/frm-cambiar-clave';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { PerfilService } from '../../shared/services/perfil-service';
import { FotoService } from '../../shared/services/foto-service';

@Component({
  imports: [RouterModule, MatButtonModule, MatDialogModule, MatIconModule, MatMenuModule, MatDividerModule],
  selector: 'app-sitio-component',
  styleUrl: './sitio-component.css',
  templateUrl: './sitio-component.html',
})
export class SitioComponent {
  readonly srvAuth = inject(AuthService);
  readonly srvHorario = inject(HorarioService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  readonly srvPerfil = inject(PerfilService);
  private readonly srvFoto = inject(FotoService);

  readonly fotoPerfil = computed(() => this.srvFoto.url(this.srvPerfil.perfil()?.foto_url));

  constructor() {
    effect(() => {
      if (this.esCliente()) {
        untracked(() => this.srvPerfil.cargar().subscribe({ error: () => undefined }));
      } else {
        untracked(() => this.srvPerfil.limpiar());
      }
    });
  }

  readonly anio = new Date().getFullYear();

  readonly esCliente = computed(() => {
    const usuario = this.srvAuth.userActualS();
    return this.srvAuth.isLoggedIn() && Number(usuario.rol_id) === Roles.Cliente;
  });

  readonly esPersonal = computed(() => {
    const usuario = this.srvAuth.userActualS();
    return this.srvAuth.isLoggedIn() && Number(usuario.rol_id) !== Roles.Cliente;
  });

  irA(seccion: string): void {
    const desplazar = () => document.getElementById(seccion)?.scrollIntoView({ behavior: 'smooth' });
    if (this.router.url.split('?')[0] === '/') {
      desplazar();
      return;
    }
    this.router.events.pipe(filter((evento) => evento instanceof NavigationEnd), take(1))
      .subscribe(() => setTimeout(desplazar, 100));
    this.router.navigate(['/']);
  }

  iniciarSesion(): void {
    this.router.navigate(['/login'], { queryParams: { volver: this.router.url } });
  }

  crearCuenta(): void {
    this.dialog.open<FrmRegistro, unknown, boolean | undefined>(FrmRegistro, {
      width: '92vw',
      maxWidth: '36rem',
      panelClass: 'dialogo-hotel',
      autoFocus: false,
      disableClose: true,
    }).afterClosed().subscribe((creada) => {
      if (creada === true) {
        this.avisar('check', `¡Bienvenido, ${this.srvAuth.primerNombre()}! Ya puede reservar en línea.`);
      }
    });
  }


  cambiarClave(): void {
    this.dialog.open<FrmCambiarClave, unknown, CambioClave | false | undefined>(FrmCambiarClave, {
      width: '92vw',
      maxWidth: '30rem',
      panelClass: 'dialogo-hotel',
      autoFocus: false,
      disableClose: true,
    }).afterClosed().subscribe((clave) => {
      if (clave === undefined || clave === false) {
        return;
      }
      this.srvAuth.cambiarClave(clave.actual, clave.nueva).subscribe({
        complete: () => this.avisar('check', 'Contraseña actualizada'),
        error: (error: HttpErrorResponse) => {
          const errores = error.error?.errors;
          const mensaje = typeof error.error?.error === 'string'
            ? error.error.error
            : errores ? Object.values(errores).join('\n') : 'No se pudo cambiar la contraseña';
          this.avisar('error', mensaje);
        },
      });
    });
  }

  cerrarSesion(): void {
    this.srvAuth.loggout();
    this.router.navigate(['/']);
  }

  private avisar(icono: string, texto: string): void {
    this.dialog.open(DialogoGeneral, {
      width: '90vw',
      maxWidth: '24rem',
      data: { icono: icono, texto: texto, textoAceptar: ' Aceptar ' },
    });
  }
}
