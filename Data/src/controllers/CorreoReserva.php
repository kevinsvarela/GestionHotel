<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

#Controla que el correo de confirmación de una reserva se envíe una sola vez
class CorreoReserva {
    private ContainerInterface $container;

    public function __construct(ContainerInterface $c){
        $this->container = $c;
    }

    #Marca el correo como enviado; reclamada = true solo la primera vez
    public function reclamar(Request $request, Response $response, array $args): Response {
        [$tipo, $id] = $this->datos($args);
        if ($tipo === null) {
            return $this->json($response, ['error' => 'Tipo o id de reserva inválido.'], 422);
        }

        $eloquent = $this->container->get('eloquent');
        $filas = $eloquent->connection()->select('CALL sp_reclamar_correo_reserva(?, ?)', [$tipo, $id]);
        $reclamada = $filas !== [] && (int) $filas[0]->reclamada === 1;

        return $this->json($response, ['reclamada' => $reclamada], 200);
    }

    #Quita la marca cuando el envío falló, para poder reintentar (no afecta a las reservas anteriores)
    public function liberar(Request $request, Response $response, array $args): Response {
        [$tipo, $id] = $this->datos($args);
        if ($tipo === null) {
            return $this->json($response, ['error' => 'Tipo o id de reserva inválido.'], 422);
        }

        $eloquent = $this->container->get('eloquent');
        $eloquent->connection()->statement('CALL sp_liberar_correo_reserva(?, ?)', [$tipo, $id]);

        return $this->json($response, ['message' => 'Marca liberada.'], 200);
    }

    private function datos(array $args): array {
        $tipo = strtoupper((string) ($args['tipo'] ?? ''));
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        if (!in_array($tipo, ['HABITACION', 'TOUR'], true) || $id === false || $id < 1) {
            return [null, null];
        }
        return [$tipo, $id];
    }

    private function json(Response $response, array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=UTF-8')
            ->withStatus($status);
    }
}
