import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ClienteModel } from '../../../shared/models/cliente-model';
import { ClienteService } from '../../../shared/services/cliente-service';

function normalizar(texto: string | null | undefined): string {
  return (texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/-/g, '').toLowerCase().trim();
}

@Component({
  imports: [MatFormFieldModule, MatInputModule, MatIconModule, MatAutocompleteModule],
  selector: 'app-buscador-cliente',
  styleUrl: './buscador-cliente.css',
  templateUrl: './buscador-cliente.html',
})
export class BuscadorCliente {
  readonly srvCliente = inject(ClienteService);

  readonly clienteId = input<number>(0);
  readonly soloLectura = input<boolean>(false);
  readonly error = input<string>('');
  readonly elegido = output<number>();

  busqueda = signal('');

  readonly cliente = computed<ClienteModel | null>(() => {
    const id = Number(this.clienteId());
    if (id < 1) {
      return null;
    }
    return (this.srvCliente.todos.value()?.data ?? []).find((opcion) => Number(opcion.id) === id) ?? null;
  });

  readonly clientesEncontrados = computed(() => {
    const texto = normalizar(this.busqueda());
    if (texto.length < 2) {
      return [];
    }
    return (this.srvCliente.todos.value()?.data ?? [])
      .filter((cliente) => normalizar(`${cliente.nombre} ${cliente.apellidos}`).includes(texto)
        || normalizar(cliente.identificacion).includes(texto))
      .slice(0, 8);
  });

  nombreCliente(cliente: ClienteModel | null): string {
    return cliente ? `${cliente.nombre} ${cliente.apellidos}` : '';
  }

  buscar(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
  }

  onClienteSeleccionado(evento: MatAutocompleteSelectedEvent): void {
    const cliente = evento.option.value as ClienteModel;
    this.busqueda.set('');
    this.elegido.emit(Number(cliente.id));
  }

  cambiarCliente(): void {
    this.busqueda.set('');
    this.elegido.emit(0);
  }
}
