import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {MatTableModule} from '@angular/material/table';
import { UsuarioService } from '../../shared/services/usuario-service';
import { UsuarioModel } from '../../shared/models/usuario-model';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { FrmUsuario } from '../forms/frm-usuario/frm-usuario';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { Roles } from '../../shared/models/roles';
import { AuthService } from '../../shared/services/auth-service';
import { FrmClaveUsuario } from '../forms/frm-clave-usuario/frm-clave-usuario';


@Component({
  imports: [MatTableModule, MatTooltipModule, MatButtonModule, MatIconModule,
            MatDialogModule
],
  selector: 'app-usuario-component',
  styleUrl: './usuario-component.css',
  templateUrl: './usuario-component.html',
})
export class UsuarioComponent implements OnInit {
  displayedColumns: string[] =
  ['id', 'identificacion', 'nombre', 'email', 'rol_nombre', 'telefono', 'botonera'];

  dataSource = signal<UsuarioModel[]>([]);

  srvUsuario = inject(UsuarioService);

  dialog = inject(MatDialog);

  private readonly srvAuth = inject(AuthService);

  readonly idActual = computed(() => Number(this.srvAuth.userActualS().id));

  buscarID = signal<number | null>(null);
  private accion: 'editar' | 'info' = 'editar';

  constructor() {
    effect(() => {
    const respuesta = this.srvUsuario.usuarios.value();
    if(respuesta !== undefined) {
      this.dataSource.set(respuesta.data);
    }
    });

    effect(() => {
      const id = this.buscarID();
      const respuesta = this.srvUsuario.usuarioPorId;
      if (id === null) {
        return;
      }

      if (respuesta.status() === 'resolved') {
        const usuario = respuesta.value()?.data ?? undefined;
        this.buscarID.set(null);
        this.srvUsuario.buscarPorId(null);
        if (this.accion === 'info') {
          this.mostrarDialogo('Información del usuario', usuario, true);
        } else {
          this.mostrarDialogo('Editar usuario', usuario, false, id);
        }
      } else if (respuesta.status() === 'error') {
        this.buscarID.set(null);
        this.srvUsuario.buscarPorId(null);
        this.alertar('error', 'No se pudo cargar el usuario');
      }
    });
  }


  public mostrarDialogo(titulo: string, datos? : UsuarioModel, info? : boolean, id?: number){
    const dialogRef= this.dialog.open<FrmUsuario, unknown, UsuarioModel | false | undefined>(FrmUsuario, {
      width: '92vw',
      maxWidth: '36rem',
      panelClass: 'dialogo-hotel',
      autoFocus: false,
      data: {
        title: titulo,
        data: datos,
        info: info
      },
      disableClose: true
    });

    dialogRef.afterClosed()
      .subscribe((objUsuario)=>{
        if(objUsuario === undefined || objUsuario === false || info){
          return;
        }
        this.srvUsuario.guardar(objUsuario, id)
        .subscribe({
          complete : () =>{
            this.srvUsuario.usuarios.reload();
            this.alertar('check', id === undefined ? 'Usuario registrado' : 'Usuario actualizado');
          },
          error: (error: HttpErrorResponse) => {
            this.alertar('error', this.mensajeError(error));
          },
        });
      });
  }

  private alertar(icono: string, mensaje: string) {
    return this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '24rem',
      data: { icono: icono, texto: mensaje, textoAceptar: ' Aceptar ' },
    });
  }

  private mensajeError(error: HttpErrorResponse): string {
    const payload: unknown = error.error;
    if (typeof payload === 'object' && payload !== null) {
      const respuesta = payload as Record<string, unknown>;
      if (typeof respuesta['error'] === 'string') {
        return respuesta['error'];
      }

      const errores = respuesta['errors'];
      if (typeof errores === 'object' && errores !== null) {
        const mensajes = Object.values(errores as Record<string, unknown>)
          .filter((mensaje): mensaje is string => typeof mensaje === 'string');
        if (mensajes.length > 0) {
          return mensajes.join('\n');
        }
      }
    }

    return `No se pudieron guardar los datos (HTTP ${error.status}).`;
  }

  //Fin de mostrar dialogo

  onCreate(): void{
    this.mostrarDialogo('Nuevo usuario');
  }

  onEdit(id: number): void {
    this.accion = 'editar';
    this.buscarID.set(id);
    this.srvUsuario.buscarPorId(id);
  }

  onInfo(id: number): void {
    this.accion = 'info';
    this.buscarID.set(id);
    this.srvUsuario.buscarPorId(id);
  }

  onResetPassword(usuario: UsuarioModel): void {
    this.dialog.open<FrmClaveUsuario, UsuarioModel, string | false | undefined>(FrmClaveUsuario, {
      width: '92vw',
      maxWidth: '30rem',
      panelClass: 'dialogo-hotel',
      autoFocus: false,
      data: usuario,
    }).afterClosed().subscribe((password) => {
      if (password === undefined || password === false) {
        return;
      }
      this.srvUsuario.cambiarClave(usuario.id!, password).subscribe({
        complete: () => this.alertar('check', `Contraseña de ${usuario.username} actualizada`),
        error: (error: HttpErrorResponse) => this.alertar('error', this.mensajeError(error)),
      });
    });
  }

  onDelete(usuario: UsuarioModel): void {
    this.confirmar('warning', `¿Eliminar al usuario ${usuario.nombre} ${usuario.apellidos} (${usuario.username})?\nEsta acción no se puede deshacer.`, ' Eliminar ')
      .afterClosed().subscribe((confirmado) => {
        if (confirmado !== true) {
          return;
        }
        this.srvUsuario.eliminar(usuario.id!).subscribe({
          complete: () => {
            this.srvUsuario.usuarios.reload();
            this.alertar('check', 'Usuario eliminado');
          },
          error: (error: HttpErrorResponse) => {
            if (error.status === 409 && this.mensajeError(error).includes('registros asociados')) {
              this.ofrecerDesactivar(usuario);
              return;
            }
            this.alertar('error', this.mensajeError(error));
          },
        });
      });
  }

  onActivar(usuario: UsuarioModel): void {
    this.cambiarEstado(usuario, 1, 'Usuario activado. Ya puede iniciar sesión.');
  }

  private ofrecerDesactivar(usuario: UsuarioModel): void {
    this.confirmar('info', `${usuario.nombre} tiene reservas o pagos registrados a su nombre, por eso no se puede eliminar.\n¿Desea desactivarlo? No podrá iniciar sesión, pero se conserva el historial.`, ' Desactivar ')
      .afterClosed().subscribe((confirmado) => {
        if (confirmado === true) {
          this.cambiarEstado(usuario, 0, 'Usuario desactivado. Ya no puede iniciar sesión.');
        }
      });
  }

  private cambiarEstado(usuario: UsuarioModel, activo: number, mensaje: string): void {
    this.srvUsuario.cambiarEstado(usuario.id!, activo).subscribe({
      complete: () => {
        this.srvUsuario.usuarios.reload();
        this.alertar('check', mensaje);
      },
      error: (error: HttpErrorResponse) => this.alertar('error', this.mensajeError(error)),
    });
  }

  private confirmar(icono: string, texto: string, textoAceptar: string) {
    return this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '22rem',
      data: { icono: icono, texto: texto, textoAceptar: textoAceptar, textoCancelar: ' Cancelar ' },
    });
  }

  ngOnInit(): void {
    this.srvUsuario.filtrar( {nombre: '', apellidos: '', email: '', rol: '', excluir_rol_id: Roles.Cliente});
  }
}
