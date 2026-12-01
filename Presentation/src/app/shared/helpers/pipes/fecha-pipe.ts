import { Pipe, PipeTransform } from '@angular/core';

type FormatoFecha = 'larga' | 'diaMes' | 'diaMesAnio' | 'mesAnio' | 'semana' | 'hora' | 'horaLarga' | 'soloHora';

const FORMATOS: Record<FormatoFecha, Intl.DateTimeFormatOptions> = {
  larga: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  diaMes: { day: 'numeric', month: 'short' },
  diaMesAnio: { day: 'numeric', month: 'short', year: 'numeric' },
  mesAnio: { month: 'short', year: 'numeric' },
  semana: { weekday: 'short', day: 'numeric', month: 'short' },
  hora: { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' },
  horaLarga: { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' },
  soloHora: { hour: 'numeric', minute: '2-digit' },
};

@Pipe({ name: 'fecha' })
export class FechaPipe implements PipeTransform {
  transform(valor: Date | string | null | undefined, formato: FormatoFecha = 'larga'): string {
    if (valor === null || valor === undefined || valor === '') {
      return '';
    }
    const fecha = valor instanceof Date
      ? valor
      : new Date(valor.length === 10 ? `${valor}T00:00:00` : valor.replace(' ', 'T'));
    return Number.isNaN(fecha.getTime()) ? '' : fecha.toLocaleString('es-CR', FORMATOS[formato]);
  }
}
