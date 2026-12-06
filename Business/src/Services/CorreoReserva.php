<?php
declare(strict_types=1);

namespace App\Services;

#Arma el asunto y el contenido del correo de confirmación de una reserva
final class CorreoReserva {
    #Recibe una fila de reservas-habitacion/filter y devuelve [asunto, html, texto]
    public static function habitacion(array $r, string $hotel = 'Hotel Caribe'): array {
        $detalle = [
            'Código' => (string) $r['codigo'],
            'Habitación' => trim(($r['tipo_habitacion_nombre'] ?? '') . ' n.° ' . ($r['habitacion_numero'] ?? '')),
            'Entrada' => self::fecha((string) ($r['fecha_entrada'] ?? '')),
            'Salida' => self::fecha((string) ($r['fecha_salida'] ?? '')),
            'Huéspedes' => (string) ($r['huespedes'] ?? ''),
            'Total' => self::colones($r['total'] ?? 0),
        ];
        return self::armar('Reserva de hospedaje ' . $r['codigo'], 'su reserva de hospedaje', $r, $detalle, $hotel);
    }

    #Recibe una fila de reservas-tour/filter y devuelve [asunto, html, texto]
    public static function tour(array $r, string $hotel = 'Hotel Caribe'): array {
        $inicio = (string) ($r['fecha_hora_inicio'] ?? '');
        $detalle = [
            'Código' => (string) $r['codigo'],
            'Tour' => (string) ($r['tour_nombre'] ?? ''),
            'Salida' => self::fecha($inicio) . ' ' . substr($inicio, 11, 5),
            'Personas' => (string) ($r['personas'] ?? ''),
            'Total' => self::colones($r['total'] ?? 0),
        ];
        return self::armar('Reserva de tour ' . $r['codigo'], 'su reserva de tour', $r, $detalle, $hotel);
    }

    public static function colones(mixed $valor): string {
        return '₡' . number_format((float) $valor, 2, ',', ' ');
    }

    public static function fecha(string $valor): string {
        $partes = explode('-', substr($valor, 0, 10));
        return count($partes) === 3 ? $partes[2] . '/' . $partes[1] . '/' . $partes[0] : $valor;
    }

    private static function armar(string $asunto, string $que, array $r, array $detalle, string $hotel): array {
        $nombre = trim(($r['cliente_nombre'] ?? '') . ' ' . ($r['cliente_apellidos'] ?? ''));
        $e = fn(string $texto): string => htmlspecialchars($texto, ENT_QUOTES, 'UTF-8');

        $filas = '';
        $plano = '';
        foreach ($detalle as $etiqueta => $valor) {
            $filas .= '<tr><td style="padding:6px 12px;color:#6e6871">' . $e($etiqueta) . '</td>'
                . '<td style="padding:6px 12px;font-weight:bold">' . $e($valor) . '</td></tr>';
            $plano .= $etiqueta . ': ' . $valor . "\n";
        }

        $html = '<div style="font-family:Arial,sans-serif;color:#352d39;max-width:480px">'
            . '<h2 style="color:#155600">' . $e($hotel) . '</h2>'
            . '<p>Hola ' . $e($nombre) . ', recibimos ' . $e($que) . '.</p>'
            . '<table style="border-collapse:collapse;background:#f7f9f6">' . $filas . '</table>'
            . '<p>Adjuntamos su comprobante en PDF. Presente el código QR que trae al hacer su check-in.</p>'
            . '<p style="color:#6e6871;font-size:12px">Este es un mensaje automático.</p></div>';

        $texto = 'Hola ' . $nombre . ', recibimos ' . $que . ".\n\n" . $plano
            . "\nAdjuntamos su comprobante en PDF. Presente el código QR que trae al hacer su check-in.\n";

        return [$asunto . ' - ' . $hotel, $html, $texto];
    }
}
