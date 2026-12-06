import { Service } from '@angular/core';
import jsPDF from 'jspdf';
import { autoTable, CellInput } from 'jspdf-autotable';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export interface SeccionReporte {
  titulo: string;
  columnas: string[];
  filas: CellInput[][];
  pie?: CellInput[];
  derecha?: number[];
}

export interface DocumentoReporte {
  titulo: string;
  subtitulo: string;
  resumen: string[];
  secciones: SeccionReporte[];
  archivo?: string;
  marca?: string;
  qr?: string;
}

type DocumentoConTabla = jsPDF & { lastAutoTable?: { finalY: number } };

const VERDE: [number, number, number] = [21, 86, 0];
const TEXTO: [number, number, number] = [53, 45, 57];
const GRIS: [number, number, number] = [110, 104, 113];

function limpiar(valor: CellInput): CellInput {
  return typeof valor === 'string' ? valor.replace(/₡/g, '¢') : valor;
}

@Service()
export class PrintService {
  private readonly logo = this.cargarLogo();

  private cargarLogo(): HTMLImageElement {
    const imagen = new Image();
    imagen.src = 'resources/logo-principal.png';
    return imagen;
  }

  print(columnHeaders: string[], rows: CellInput[][], title: string, save = false): void {
    this.imprimir({ titulo: title, subtitulo: '', resumen: [], secciones: [{ titulo: '', columnas: columnHeaders, filas: rows }] }, save);
  }

  private construir(reporte: DocumentoReporte): DocumentoConTabla {
    const doc: DocumentoConTabla = new jsPDF({
      orientation: 'portrait',
      unit: 'px',
      format: 'letter'});

    const ancho = doc.internal.pageSize.getWidth();
    const alto = doc.internal.pageSize.getHeight();
    const margen = 32;

    doc.setFillColor(...VERDE);
    doc.rect(0, 0, ancho, 6, 'F');

    if (this.logo.complete && this.logo.naturalWidth > 0) {
      const altoLogo = 46;
      const anchoLogo = altoLogo * this.logo.naturalWidth / this.logo.naturalHeight;
      doc.addImage(this.logo, 'PNG', ancho - margen - anchoLogo, 12, anchoLogo, altoLogo);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...VERDE);
    doc.text(reporte.marca ?? 'Gestión Hotel', margen, 28);

    doc.setFontSize(16);
    doc.setTextColor(...TEXTO);
    doc.text(reporte.titulo, margen, 46);

    let y = 60;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...GRIS);
    if (reporte.subtitulo !== '') {
      doc.text(reporte.subtitulo, margen, y);
      y += 14;
    }

    const tamanoQr = 64;
    const anchoTexto = ancho - margen * 2 - (reporte.qr ? tamanoQr + 12 : 0);
    const inicioQr = y;
    if (reporte.qr) {
      doc.addImage(reporte.qr, 'PNG', ancho - margen - tamanoQr, y - 4, tamanoQr, tamanoQr);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...GRIS);
      doc.text('Escanear para el check-in', ancho - margen - tamanoQr / 2, y + tamanoQr + 6, { align: 'center' });
    }

    if (reporte.resumen.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...TEXTO);
      const lineas: string[] = doc.splitTextToSize(String(limpiar(reporte.resumen.join('     '))), anchoTexto);
      doc.text(lineas, margen, y);
      y += lineas.length * 12 + 6;
    }
    if (reporte.qr) {
      y = Math.max(y, inicioQr + tamanoQr + 14);
    }

    for (const seccion of reporte.secciones) {
      if (y > alto - 90) {
        doc.addPage();
        y = 40;
      }

      if (seccion.titulo !== '') {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(...VERDE);
        doc.text(seccion.titulo, margen, y + 4);
        y += 12;
      }

      const columnStyles: Record<string, { halign: 'right' }> = {};
      for (const indice of seccion.derecha ?? []) {
        columnStyles[String(indice)] = { halign: 'right' };
      }

      const cuerpo: CellInput[][] = seccion.filas.length > 0
        ? seccion.filas.map((fila) => fila.map(limpiar))
        : [[{ content: 'Sin datos en este rango de fechas', colSpan: seccion.columnas.length, styles: { halign: 'center', textColor: GRIS } }]];

      autoTable(doc, {
        startY: y,
        head: [seccion.columnas],
        body: cuerpo,
        foot: seccion.pie && seccion.filas.length > 0 ? [seccion.pie.map(limpiar)] : undefined,
        showFoot: 'lastPage',
        margin: { left: margen, right: margen },
        styles: { fontSize: 8, cellPadding: 4, textColor: TEXTO },
        headStyles: { fillColor: VERDE, textColor: [255, 255, 255], fontStyle: 'bold' },
        footStyles: { fillColor: [238, 241, 236], textColor: TEXTO, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [247, 249, 246] },
        columnStyles,
      });

      y = (doc.lastAutoTable?.finalY ?? y) + 22;
    }

    const paginas = doc.getNumberOfPages();
    for (let pagina = 1; pagina <= paginas; pagina++) {
      doc.setPage(pagina);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...GRIS);
      doc.text(`Página ${pagina} de ${paginas}`, ancho - margen, alto - 16, { align: 'right' });
    }

    return doc;
  }

  //El mismo PDF que se descarga, en base64, para adjuntarlo a un correo
  pdfBase64(reporte: DocumentoReporte): string {
    return this.construir(reporte).output('datauristring').split(',')[1];
  }

  imprimir(reporte: DocumentoReporte, save = false): void {
    const doc = this.construir(reporte);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const nombre = `${reporte.archivo ?? 'reporte'}-${timestamp}.pdf`;
    if (Capacitor.isNativePlatform()) {
      this.compartir(doc, nombre).catch(() => undefined);
    } else if (save) {
      doc.save(nombre);
    } else {
      //Los navegadores bloquean abrir un data URL en una pestaña nueva; con un blob sí se puede ver el PDF
      const url = String(doc.output('bloburl'));
      if (window.open(url, '_blank') === null) {
        window.location.assign(url);
      }
    }
  }

  //CSV para Excel: UTF-8 con BOM para que se vean las tildes y punto y coma como separador (Excel en español)
  exportarCsv(reporte: DocumentoReporte): void {
    const celda = (valor: CellInput): string => {
      const texto = typeof valor === 'object' && valor !== null && 'content' in valor
        ? String(valor.content ?? '')
        : String(valor ?? '');
      //Si empieza con =, +, - o @ se antepone una comilla para que Excel no lo trate como fórmula
      const seguro = /^[=+\-@]/.test(texto) && isNaN(Number(texto)) ? `'${texto}` : texto;
      return /[";\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
    };
    const linea = (valores: CellInput[]): string => valores.map(celda).join(';');

    const lineas: string[] = [linea([reporte.titulo])];
    if (reporte.subtitulo !== '') {
      lineas.push(linea([reporte.subtitulo]));
    }
    for (const dato of reporte.resumen) {
      lineas.push(linea([dato]));
    }
    for (const seccion of reporte.secciones) {
      lineas.push('');
      if (seccion.titulo !== '') {
        lineas.push(linea([seccion.titulo]));
      }
      const tabla = this.prepararCsv(seccion);
      lineas.push(linea(tabla.columnas));
      for (const fila of tabla.filas) {
        lineas.push(linea(fila));
      }
      if (tabla.pie && tabla.filas.length > 0) {
        lineas.push(linea(tabla.pie));
      }
    }

    const contenido = '﻿' + lineas.join('\r\n') + '\r\n';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const nombre = `${reporte.archivo ?? 'reporte'}-${timestamp}.csv`;
    if (Capacitor.isNativePlatform()) {
      this.compartirCsv(contenido, nombre).catch(() => undefined);
      return;
    }
    const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(url);
  }


  //Excel muestra #### cuando un número o una fecha no cabe en la columna, y no puede sumar "₡12 345,00".
  //Por eso en el CSV los montos van como números puros (la moneda pasa al encabezado o a otra columna) y la hora va separada.
  private prepararCsv(seccion: SeccionReporte): { columnas: string[]; filas: string[][]; pie?: string[] } {
    const texto = (valor: CellInput): string => typeof valor === 'object' && valor !== null && 'content' in valor
      ? String(valor.content ?? '') : String(valor ?? '');
    const filas = seccion.filas.map((fila) => fila.map(texto));
    const pie = seccion.pie && seccion.filas.length > 0 ? seccion.pie.map(texto) : undefined;
    const todas = pie ? [...filas, pie] : filas;

    const dinero = /^([₡$])\s*(-?[\d\s.]+(?:,\d+)?)$/;
    const entero = /^-?\d{1,3}(?: \d{3})+(?:,\d+)?$/;
    const porcentaje = /^(-?\d+(?:,\d+)?) %$/;
    const fechaHora = /^(\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2})$/;
    const limpio = (numero: string): string => numero.replace(/[\s.]/g, '');

    const columnas: string[] = [];
    const salida: string[][] = todas.map(() => []);
    seccion.columnas.forEach((nombre, indice) => {
      const valores = todas.map((fila) => fila[indice] ?? '');
      const monedas = new Set(valores.map((v) => dinero.exec(v)?.[1]).filter((m) => m !== undefined));
      const hayPorcentaje = valores.some((v) => porcentaje.test(v));
      const hayFechaHora = valores.some((v) => fechaHora.test(v));
      const dosMonedas = monedas.size === 2;

      if (hayFechaHora) {
        columnas.push(nombre, 'Hora');
      } else if (dosMonedas) {
        columnas.push(nombre, `Moneda de ${nombre.toLowerCase()}`);
      } else if (monedas.size === 1) {
        columnas.push(`${nombre} (${monedas.has('$') ? 'US$' : '₡'})`);
      } else {
        columnas.push(hayPorcentaje ? `${nombre} (%)` : nombre);
      }

      valores.forEach((valor, fila) => {
        const dineroCoincide = dinero.exec(valor);
        const fechaCoincide = fechaHora.exec(valor);
        const porcentajeCoincide = porcentaje.exec(valor);
        if (fechaCoincide) {
          salida[fila].push(fechaCoincide[1], fechaCoincide[2]);
        } else if (dineroCoincide) {
          salida[fila].push(limpio(dineroCoincide[2]));
          if (dosMonedas) {
            salida[fila].push(dineroCoincide[1] === '$' ? 'USD' : 'CRC');
          }
        } else if (porcentajeCoincide) {
          salida[fila].push(porcentajeCoincide[1]);
        } else {
          salida[fila].push(entero.test(valor) ? limpio(valor) : valor);
          if (hayFechaHora || dosMonedas) {
            salida[fila].push('');
          }
        }
      });
    });

    return {
      columnas,
      filas: pie ? salida.slice(0, -1) : salida,
      pie: pie ? salida[salida.length - 1] : undefined,
    };
  }

  private async compartirCsv(contenido: string, nombre: string): Promise<void> {
    const archivo = await Filesystem.writeFile({ path: nombre, data: contenido, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: nombre, url: archivo.uri, dialogTitle: 'Abrir o guardar el CSV' });
  }

  private async compartir(doc: jsPDF, nombre: string): Promise<void> {
    const contenido = doc.output('datauristring').split(',')[1];
    const archivo = await Filesystem.writeFile({ path: nombre, data: contenido, directory: Directory.Cache });
    await Share.share({ title: nombre, url: archivo.uri, dialogTitle: 'Abrir o guardar el PDF' });
  }
}
