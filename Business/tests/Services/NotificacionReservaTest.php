<?php
declare(strict_types=1);

namespace App\Tests\Services;

use App\Services\NotificacionReserva;
use PHPUnit\Framework\TestCase;

final class NotificacionReservaTest extends TestCase
{
    public function testAceptaUnPdfEnBase64(): void
    {
        $pdf = "%PDF-1.3\ncontenido";
        self::assertSame($pdf, NotificacionReserva::decodificarPdf(base64_encode($pdf)));
    }

    public function testRechazaLoQueNoEsPdf(): void
    {
        self::assertNull(NotificacionReserva::decodificarPdf(base64_encode('<html>no es pdf</html>')));
        self::assertNull(NotificacionReserva::decodificarPdf('esto no es base64 !!!'));
        self::assertNull(NotificacionReserva::decodificarPdf(''));
        self::assertNull(NotificacionReserva::decodificarPdf(['pdf']));
        self::assertNull(NotificacionReserva::decodificarPdf(null));
    }

    public function testRechazaUnPdfDemasiadoGrande(): void
    {
        $grande = '%PDF-' . str_repeat('a', NotificacionReserva::MAXIMO_PDF);
        self::assertNull(NotificacionReserva::decodificarPdf(base64_encode($grande)));
    }

    public function testSoloSeEnviaPorReservasVigentes(): void
    {
        self::assertTrue(NotificacionReserva::estadoPermitido(['estado' => 'PENDIENTE']));
        self::assertTrue(NotificacionReserva::estadoPermitido(['estado' => 'CONFIRMADA']));
        foreach (['CANCELADA', 'FINALIZADA', 'EN_CURSO', 'NO_SE_PRESENTO', ''] as $estado) {
            self::assertFalse(NotificacionReserva::estadoPermitido(['estado' => $estado]));
        }
        self::assertFalse(NotificacionReserva::estadoPermitido([]));
    }
}
