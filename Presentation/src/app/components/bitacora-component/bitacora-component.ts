import { Component, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatTableModule } from '@angular/material/table';
import { form, FormField } from '@angular/forms/signals';
import { BitacoraService } from '../../shared/services/bitacora-service';
import { BitacoraModel } from '../../shared/models/bitacora-model';

type FilterForm = {
  usuario: string;
  modulo: string;
  accion: string;
  resultado: string;
  desde: string;
  hasta: string;
};

function aTexto(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

@Component({
  imports: [MatButtonModule, MatIconModule, MatTableModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatDatepickerModule, MatPaginatorModule, FormField, DatePipe],
  selector: 'app-bitacora-component',
  templateUrl: './bitacora-component.html',
  styleUrl: './bitacora-component.css',
})
export class BitacoraComponent implements OnInit {
  dataSource = signal<BitacoraModel[]>([]);
  total = signal(0);

  srvBitacora = inject(BitacoraService);

  readonly displayedColumns = ['fecha', 'usuario', 'accion', 'modulo', 'resultado', 'ip'];

  //Mismos nombres de módulo que escribe la capa de negocio
  readonly modulos = ['Sesión', 'Usuarios', 'Roles', 'Perfil', 'Reservas de hospedaje', 'Reservas de tours', 'Pagos',
    'Habitaciones', 'Tipos de habitación', 'Servicios', 'Tours', 'Programación de tours', 'Guías', 'Idiomas', 'Fotos'];
  readonly acciones = ['Inició sesión', 'Cerró sesión', 'Cambió su contraseña', 'Registró una cuenta', 'Creó',
    'Modificó', 'Canceló', 'Anuló', 'Eliminó', 'Resolvió', 'Envió comprobante'];

  private readonly filtroVacio: FilterForm = { usuario: '', modulo: '', accion: '', resultado: '', desde: '', hasta: '' };
  panelFilterState = signal(false);
  objFilter = signal<FilterForm>({ ...this.filtroVacio });
  frmFilter = form(this.objFilter);

  constructor() {
    effect(() => {
      const filtro = this.objFilter();
      untracked(() => this.srvBitacora.filtrar({
        usuario: filtro.usuario.trim(),
        modulo: filtro.modulo,
        accion: filtro.accion,
        resultado: filtro.resultado,
        desde: filtro.desde,
        hasta: filtro.hasta,
      }));
    });

    effect(() => {
      const respuesta = this.srvBitacora.registros.value();
      if (respuesta !== undefined) {
        this.dataSource.set(respuesta.data);
        this.total.set(respuesta.pagination?.total ?? respuesta.data.length);
      }
    });
  }

  aFecha(valor: string): Date {
    return new Date(valor.replace(' ', 'T'));
  }

  fechaCalendario(texto: string): Date | null {
    return texto === '' ? null : new Date(`${texto.substring(0, 10)}T00:00:00`);
  }

  cambiarFecha(campo: 'desde' | 'hasta', fecha: Date | null): void {
    this.objFilter.update((actual) => ({ ...actual, [campo]: fecha ? aTexto(fecha) : '' }));
  }

  onPage(evento: PageEvent): void {
    this.srvBitacora.cambiarPagina(evento.pageIndex * evento.pageSize, evento.pageSize);
  }

  toggleFilterPanel(): void {
    if (this.panelFilterState()) {
      this.objFilter.set({ ...this.filtroVacio });
      this.panelFilterState.set(false);
    } else {
      this.panelFilterState.set(true);
    }
  }

  ngOnInit(): void {
    this.objFilter.set({ ...this.filtroVacio });
  }
}
