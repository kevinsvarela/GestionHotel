<?php
declare(strict_types=1);

namespace App\Tests\Services;

use App\Services\BitacoraMiddleware;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class BitacoraMiddlewareTest extends TestCase
{
    public function testLasConsultasNoSeRegistran(): void
    {
        self::assertNull(BitacoraMiddleware::describir('GET', '/api/pagos'));
        self::assertNull(BitacoraMiddleware::describir('OPTIONS', '/api/pagos'));
    }

    public function testLasRutasPublicasNoSeRegistran(): void
    {
        self::assertNull(BitacoraMiddleware::describir('POST', '/api/publico/tours'));
        self::assertNull(BitacoraMiddleware::describir('POST', '/api/desconocido'));
    }

    public function testRenovarSesionNoSeRegistra(): void
    {
        self::assertNull(BitacoraMiddleware::describir('PATCH', '/api/auth/refresh-session/3'));
    }

    #[DataProvider('eventos')]
    public function testDescribeLaAccion(string $metodo, string $ruta, array $esperado): void
    {
        self::assertSame($esperado, BitacoraMiddleware::describir($metodo, $ruta));
    }

    public static function eventos(): array
    {
        return [
            'login' => ['POST', '/api/auth/login', ['Inició sesión', 'Sesión', null]],
            'logout' => ['DELETE', '/api/auth/loggout/4', ['Cerró sesión', 'Sesión', '4']],
            'clave' => ['PATCH', '/api/auth/cambiar-clave/4', ['Cambió su contraseña', 'Sesión', '4']],
            'crear' => ['POST', '/api/pagos', ['Creó', 'Pagos', null]],
            'modificar' => ['PUT', '/api/habitaciones/12', ['Modificó', 'Habitaciones', '12']],
            'eliminar' => ['DELETE', '/api/tours/3', ['Eliminó', 'Tours', '3']],
            'cancelar' => ['PATCH', '/api/reservas-habitacion/9/cancelar', ['Canceló', 'Reservas de hospedaje', '9']],
            'anular' => ['PATCH', '/api/pagos/5/anular', ['Anuló', 'Pagos', '5']],
            'resolver foto' => ['PATCH', '/api/fotos-tour/2', ['Resolvió', 'Fotos', '2']],
            'quitar foto perfil' => ['DELETE', '/api/perfil/foto', ['Eliminó', 'Perfil', null]],
            'correo' => ['POST', '/api/reservas-tour/4/correo', ['Envió comprobante', 'Reservas de tours', '4']],
            'perfil' => ['PUT', '/api/perfil', ['Modificó', 'Perfil', null]],
        ];
    }
}
