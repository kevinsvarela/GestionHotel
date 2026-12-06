<?php
declare(strict_types=1);

namespace App\Validators;

use DateTimeImmutable;

#Valida el rango de fechas que se consulta en el mapa de disponibilidad
final class MapaDisponibilidadValidator {
    public const MAXIMO_DIAS = 31;

    public function validate(string $desde, string $hasta): array {
        $errores = [];
        $fechaDesde = DateTimeImmutable::createFromFormat('!Y-m-d', $desde);
        $fechaHasta = DateTimeImmutable::createFromFormat('!Y-m-d', $hasta);

        if ($fechaDesde === false || $fechaDesde->format('Y-m-d') !== $desde) {
            $errores['desde'] = 'La fecha inicial es obligatoria y debe tener el formato AAAA-MM-DD.';
        }
        if ($fechaHasta === false || $fechaHasta->format('Y-m-d') !== $hasta) {
            $errores['hasta'] = 'La fecha final es obligatoria y debe tener el formato AAAA-MM-DD.';
        }
        if ($errores !== []) {
            return $errores;
        }
        if ($fechaDesde > $fechaHasta) {
            $errores['hasta'] = 'La fecha final no puede ser anterior a la inicial.';
        } elseif ($fechaDesde->diff($fechaHasta)->days + 1 > self::MAXIMO_DIAS) {
            $errores['hasta'] = 'El rango no puede ser mayor a ' . self::MAXIMO_DIAS . ' días.';
        }
        return $errores;
    }
}
