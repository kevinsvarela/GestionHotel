<?php
declare(strict_types=1);

namespace App\Tests\Services;

use App\Services\CorreoReserva;
use PHPUnit\Framework\TestCase;

final class CorreoReservaTest extends TestCase
{
    public function testCorreoDeHabitacionTraeLosDatosDeLaReserva(): void
    {
        [$asunto, $html, $texto] = CorreoReserva::habitacion([
            'codigo' => 'RH-0042', 'cliente_nombre' => 'María', 'cliente_apellidos' => 'Rodríguez',
            'tipo_habitacion_nombre' => 'Doble', 'habitacion_numero' => '201',
            'fecha_entrada' => '2026-12-10', 'fecha_salida' => '2026-12-13', 'huespedes' => 2, 'total' => 120000,
        ]);

        self::assertStringContainsString('RH-0042', $asunto);
        foreach (['María Rodríguez', 'Doble n.° 201', '10/12/2026', '13/12/2026', '₡120 000,00'] as $dato) {
            self::assertStringContainsString($dato, $html);
            self::assertStringContainsString($dato, $texto);
        }
    }

    public function testCorreoDeTourTraeLaSalida(): void
    {
        [$asunto, , $texto] = CorreoReserva::tour([
            'codigo' => 'RT-0007', 'cliente_nombre' => 'Ana', 'cliente_apellidos' => 'Mora',
            'tour_nombre' => 'Snorkel en Punta Uva', 'fecha_hora_inicio' => '2026-12-11 08:30:00',
            'personas' => 3, 'total' => 54000,
        ]);

        self::assertStringContainsString('RT-0007', $asunto);
        self::assertStringContainsString('Snorkel en Punta Uva', $texto);
        self::assertStringContainsString('11/12/2026 08:30', $texto);
    }

    public function testEscapaElHtmlDelNombre(): void
    {
        [, $html] = CorreoReserva::habitacion([
            'codigo' => 'RH-1', 'cliente_nombre' => '<script>x</script>', 'cliente_apellidos' => '',
        ]);

        self::assertStringNotContainsString('<script>', $html);
    }
}
