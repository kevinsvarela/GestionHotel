<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

class Mapa {
    private ContainerInterface $container;

    public function __construct(ContainerInterface $c){
        $this->container = $c;
    }

    public function disponibilidad(Request $request, Response $response, array $args): Response {
        $params = $request->getQueryParams();
        $desde = trim((string) ($params['desde'] ?? ''));
        $hasta = trim((string) ($params['hasta'] ?? ''));
        $fechaDesde = \DateTimeImmutable::createFromFormat('!Y-m-d', $desde);
        $fechaHasta = \DateTimeImmutable::createFromFormat('!Y-m-d', $hasta);
        if ($fechaDesde === false || $fechaDesde->format('Y-m-d') !== $desde
            || $fechaHasta === false || $fechaHasta->format('Y-m-d') !== $hasta || $fechaDesde > $fechaHasta) {
            return $this->json($response, ['error' => 'Debe indicar un rango de fechas válido (AAAA-MM-DD).'], 422);
        }

        $eloquent = $this->container->get('eloquent');
        ReservaHabitacion::marcarNoShows();
        $habitaciones = $eloquent->connection()->select('CALL sp_mapa_habitaciones()');
        $reservas = $eloquent->connection()->select('CALL sp_mapa_reservas(?, ?)', [$desde, $hasta]);

        return $this->json($response, ['data' => [
            'desde' => $desde,
            'hasta' => $hasta,
            'habitaciones' => $habitaciones,
            'reservas' => $reservas,
        ]], 200);
    }

    private function json(Response $response, array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=UTF-8')
            ->withStatus($status);
    }
}
