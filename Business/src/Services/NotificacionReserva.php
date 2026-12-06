<?php
declare(strict_types=1);

namespace App\Services;

use Throwable;

#Envía al cliente el correo de su reserva con el comprobante en PDF (el QR viene dentro del PDF)
final class NotificacionReserva {
    public const MAXIMO_PDF = 3 * 1024 * 1024;

    public function __construct(private DataService $data, private CorreoService $correo) {}

    #Decodifica el PDF que envía la aplicación. Devuelve null si no es un PDF válido o es demasiado grande
    public static function decodificarPdf(mixed $base64): ?string {
        if (!is_string($base64) || $base64 === '' || strlen($base64) > self::MAXIMO_PDF * 4 / 3 + 8) {
            return null;
        }
        $pdf = base64_decode($base64, true);
        if ($pdf === false || strlen($pdf) > self::MAXIMO_PDF || !str_starts_with($pdf, '%PDF-')) {
            return null;
        }
        return $pdf;
    }

    #Busca la reserva con los datos del cliente y de la habitación o el tour; null si no existe
    public function buscar(string $recurso, string $id): ?array {
        $base = $this->data->obtener($recurso . '/' . rawurlencode($id));
        $codigo = (string) ($base['data']['codigo'] ?? '');
        if ($codigo === '') {
            return null;
        }
        $lista = $this->data->obtener($recurso . '/filter/0/1', ['codigo' => $codigo]);
        return $lista['data'][0] ?? null;
    }

    #Solo se escribe por reservas que siguen vigentes
    public static function estadoPermitido(array $reserva): bool {
        return in_array($reserva['estado'] ?? '', ['PENDIENTE', 'CONFIRMADA'], true);
    }

    #Resultado: 'enviado', 'ya_enviado' (ya salió antes o la reserva es anterior), 'no_configurado' o 'fallo'
    public function habitacion(array $reserva, string $pdf): string {
        return $this->enviar('HABITACION', $reserva, $pdf, CorreoReserva::habitacion($reserva));
    }

    public function tour(array $reserva, string $pdf): string {
        return $this->enviar('TOUR', $reserva, $pdf, CorreoReserva::tour($reserva));
    }

    private function enviar(string $tipo, array $reserva, string $pdf, array $contenido): string {
        if (!$this->correo->configurado()) {
            return 'no_configurado';
        }

        $ruta = 'correo-reservas/' . $tipo . '/' . rawurlencode((string) $reserva['id']);
        $reclamada = false;
        try {
            #Se reclama primero: solo una petición logra enviar el correo de cada reserva
            $resultado = json_decode((string) $this->data->put($ruta, '{}')->getBody(), true);
            $reclamada = ($resultado['reclamada'] ?? false) === true;
            if (!$reclamada) {
                return 'ya_enviado';
            }

            $cliente = $this->data->obtener('usuarios/' . rawurlencode((string) $reserva['cliente_id']));
            $email = (string) ($cliente['data']['email'] ?? '');

            [$asunto, $html, $texto] = $contenido;
            $nombre = trim(($reserva['cliente_nombre'] ?? '') . ' ' . ($reserva['cliente_apellidos'] ?? ''));
            $enviado = $this->correo->enviar($email, $nombre, $asunto, $html, $texto,
                ['comprobante-' . $reserva['codigo'] . '.pdf' => $pdf]);
            if (!$enviado) {
                $this->liberar($ruta);
            }
            return $enviado ? 'enviado' : 'fallo';
        } catch (Throwable $e) {
            error_log('No se pudo preparar el correo de la reserva ' . ($reserva['codigo'] ?? '') . ': ' . $e->getMessage());
            if ($reclamada) {
                $this->liberar($ruta);
            }
            return 'fallo';
        }
    }

    private function liberar(string $ruta): void {
        try {
            $this->data->delete($ruta);
        } catch (Throwable) {
            #Si tampoco se puede liberar, la reserva queda sin correo pero no se repite
        }
    }
}
