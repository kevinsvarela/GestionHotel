import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Capacitor } from '@capacitor/core';
import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';

//Los códigos de reserva de hospedaje tienen la forma RH-0001
const CODIGO_RESERVA = /^RH-\d+$/;

@Component({
  selector: 'app-escanear-reserva-component',
  imports: [MatIconModule],
  styleUrl: './escanear-reserva-component.css',
  templateUrl: './escanear-reserva-component.html',
})
export class EscanearReservaComponent {
  private readonly router = inject(Router);

  readonly esApp = Capacitor.isNativePlatform();
  readonly escaneando = signal(false);
  readonly mensaje = signal('');

  async escanear(): Promise<void> {
    this.mensaje.set('');
    this.escaneando.set(true);
    try {
      if (!(await BarcodeScanner.isSupported()).supported) {
        this.mensaje.set('Este dispositivo no puede escanear códigos QR.');
        return;
      }
      const permisos = await BarcodeScanner.requestPermissions();
      if (permisos.camera !== 'granted' && permisos.camera !== 'limited') {
        this.mensaje.set('Se necesita el permiso de la cámara para escanear el QR.');
        return;
      }
      //El escáner de Google se descarga la primera vez que se usa
      if (!(await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable()).available) {
        await BarcodeScanner.installGoogleBarcodeScannerModule();
        this.mensaje.set('Se está preparando el escáner, vuelva a intentarlo en unos segundos.');
        return;
      }

      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      const codigo = (barcodes[0]?.rawValue ?? '').trim().toUpperCase();
      if (codigo === '') {
        return;
      }
      if (!CODIGO_RESERVA.test(codigo)) {
        this.mensaje.set('El código escaneado no es de una reserva del hotel.');
        return;
      }
      //Abre la lista de reservas filtrada por ese código, donde está el botón de check-in
      await this.router.navigate(['/reserva'], { queryParams: { codigo } });
    } catch {
      this.mensaje.set('No se pudo escanear el código. Intente de nuevo.');
    } finally {
      this.escaneando.set(false);
    }
  }
}
