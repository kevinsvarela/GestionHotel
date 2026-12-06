<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use Illuminate\Database\QueryException;

class FotoTour {
    private ContainerInterface $container;

    public function __construct(ContainerInterface $c){
        $this->container = $c;
    }

    public function pendientes(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $filas = $eloquent->connection()->select('CALL sp_obtener_fotos_pendientes()');
        return $this->json($response, ['data' => $filas], 200);
    }

    public function create(Request $request, Response $response, array $args): Response {
        $datos = json_decode((string) $request->getBody(), true);
        $tour = filter_var($datos['tour_id'] ?? '', FILTER_VALIDATE_INT);
        $usuario = filter_var($datos['usuario_id'] ?? '', FILTER_VALIDATE_INT);
        $url = (string) ($datos['foto_url'] ?? '');
        if ($tour === false || $usuario === false || $url === '') {
            return $this->json($response, ['error' => 'Datos de la foto incompletos.'], 422);
        }
        try {
            $eloquent = $this->container->get('eloquent');
            $fila = $eloquent->connection()->selectOne('CALL sp_crear_foto_tour(?, ?, ?)', [$tour, $usuario, $url]);
        } catch (QueryException) {
            return $this->json($response, ['error' => 'No se pudo guardar la foto: el tour o el usuario no existen.'], 422);
        }
        return $this->json($response, ['data' => ['id' => (int) $fila->id]], 201);
    }

    public function resolver(Request $request, Response $response, array $args): Response {
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        $datos = json_decode((string) $request->getBody(), true);
        $estado = (string) ($datos['estado'] ?? '');
        if ($id === false || !in_array($estado, ['APROBADA', 'RECHAZADA'], true)) {
            return $this->json($response, ['error' => 'El estado debe ser APROBADA o RECHAZADA.'], 422);
        }
        $eloquent = $this->container->get('eloquent');
        $fila = $eloquent->connection()->selectOne('CALL sp_resolver_foto_tour(?, ?)', [$id, $estado]);
        if ((int) $fila->afectadas === 0) {
            return $this->json($response, ['error' => 'La foto no existe o ya fue revisada.'], 404);
        }
        return $this->json($response, ['data' => ['id' => $id, 'estado' => $estado]], 200);
    }

    private function json(Response $response, array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=UTF-8')
            ->withStatus($status);
    }
}
