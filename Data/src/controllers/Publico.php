<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

class Publico {
    private ContainerInterface $container;

    public function __construct(ContainerInterface $c){
        $this->container = $c;
    }

    public function tiposHabitacion(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $filas = $eloquent->connection()->select('CALL sp_obtener_tipos_publicos()');
        $tipos = [];
        foreach ($filas as $fila) {
            $tipos[] = $this->tipo($fila);
        }
        return $this->json($response, ['data' => $tipos], 200);
    }

    public function disponibilidad(Request $request, Response $response, array $args): Response {
        $params = $request->getQueryParams();
        $entrada = $this->fecha((string) ($params['entrada'] ?? ''));
        $salida = $this->fecha((string) ($params['salida'] ?? ''));
        $huespedes = filter_var($params['huespedes'] ?? '', FILTER_VALIDATE_INT);
        if ($entrada === null || $salida === null || $huespedes === false || $huespedes < 1) {
            return $this->json($response, ['error' => 'Debe indicar entrada, salida (AAAA-MM-DD) y huéspedes.'], 422);
        }
        $eloquent = $this->container->get('eloquent');
        ReservaHabitacion::marcarNoShows();
        $filas = $eloquent->connection()->select('CALL sp_obtener_tipos_disponibles(?, ?, ?)', [$entrada, $salida, $huespedes]);
        $tipos = [];
        foreach ($filas as $fila) {
            $tipo = $this->tipo($fila);
            $tipo->libres = (int) $fila->libres;
            $tipos[] = $tipo;
        }
        return $this->json($response, ['data' => $tipos], 200);
    }

    public function tours(Request $request, Response $response, array $args): Response {
        $params = $request->getQueryParams();
        $desde = $this->fechaHora((string) ($params['desde'] ?? ''));
        $hasta = $this->fechaHora((string) ($params['hasta'] ?? ''));
        if ($desde === null || $hasta === null) {
            return $this->json($response, ['error' => 'Debe indicar desde y hasta (AAAA-MM-DD HH:MM:SS).'], 422);
        }
        $eloquent = $this->container->get('eloquent');
        TourProgramado::actualizarEstados();
        $filas = $eloquent->connection()->select('CALL sp_obtener_tours_disponibles(?, ?)', [$desde, $hasta]);
        $tours = [];
        foreach ($filas as $fila) {
            $fila->precio_persona = (float) $fila->precio_persona;
            $fila->latitud = $fila->latitud === null ? null : (float) $fila->latitud;
            $fila->longitud = $fila->longitud === null ? null : (float) $fila->longitud;
            $fila->cupo = (int) $fila->cupo;
            $fila->disponibles = (int) $fila->disponibles;
            $tours[] = $fila;
        }
        return $this->json($response, ['data' => $tours], 200);
    }

    public function tour(Request $request, Response $response, array $args): Response {
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['error' => 'Tour no válido.'], 422);
        }
        $eloquent = $this->container->get('eloquent');
        $tour = $eloquent->connection()->selectOne('CALL sp_obtener_tour_publico(?)', [$id]);
        if ($tour === null) {
            return $this->json($response, ['error' => 'Tour no encontrado.'], 404);
        }
        $tour->id = (int) $tour->id;
        $tour->duracion_minutos = (int) $tour->duracion_minutos;
        $tour->precio_persona = (float) $tour->precio_persona;
        $tour->latitud = $tour->latitud === null ? null : (float) $tour->latitud;
        $tour->longitud = $tour->longitud === null ? null : (float) $tour->longitud;
        return $this->json($response, ['data' => $tour], 200);
    }

    public function fotosTour(Request $request, Response $response, array $args): Response {
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['error' => 'Tour no válido.'], 422);
        }
        $eloquent = $this->container->get('eloquent');
        $filas = $eloquent->connection()->select('CALL sp_obtener_fotos_tour(?)', [$id]);
        return $this->json($response, ['data' => $filas], 200);
    }

    public function fotosTipoHabitacion(Request $request, Response $response, array $args): Response {
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['error' => 'Tipo de habitación no válido.'], 422);
        }
        $eloquent = $this->container->get('eloquent');
        $filas = $eloquent->connection()->select('CALL sp_obtener_fotos_tipo_habitacion(?)', [$id]);
        return $this->json($response, ['data' => $filas], 200);
    }

    public function habitacionLibre(Request $request, Response $response, array $args): Response {
        $params = $request->getQueryParams();
        $tipo = filter_var($params['tipo'] ?? '', FILTER_VALIDATE_INT);
        $entrada = $this->fecha((string) ($params['entrada'] ?? ''));
        $salida = $this->fecha((string) ($params['salida'] ?? ''));
        if ($tipo === false || $entrada === null || $salida === null) {
            return $this->json($response, ['error' => 'Debe indicar tipo, entrada y salida.'], 422);
        }
        $eloquent = $this->container->get('eloquent');
        ReservaHabitacion::marcarNoShows();
        $habitacion = $eloquent->connection()->selectOne('CALL sp_obtener_habitacion_libre(?, ?, ?)', [$tipo, $entrada, $salida]);
        if ($habitacion === null) {
            return $this->json($response, ['error' => 'No hay habitaciones libres de ese tipo en esas fechas.'], 404);
        }
        return $this->json($response, ['data' => ['id' => (int) $habitacion->id, 'numero' => $habitacion->numero]], 200);
    }

    private function tipo(object $fila): object {
        return (object) [
            'id' => (int) $fila->id,
            'nombre' => $fila->nombre,
            'descripcion' => $fila->descripcion,
            'capacidad' => (int) $fila->capacidad,
            'precio_noche' => (float) $fila->precio_noche,
            'foto_url' => $fila->foto_url,
            'servicios' => $fila->servicios,
        ];
    }

    private function fecha(string $valor): ?string {
        $fecha = \DateTimeImmutable::createFromFormat('!Y-m-d', $valor);
        return $fecha !== false && $fecha->format('Y-m-d') === $valor ? $valor : null;
    }

    private function fechaHora(string $valor): ?string {
        $fecha = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $valor);
        return $fecha !== false && $fecha->format('Y-m-d H:i:s') === $valor ? $valor : null;
    }

    private function json(Response $response, array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=UTF-8')
            ->withStatus($status);
    }
}
