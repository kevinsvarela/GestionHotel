<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use Illuminate\Database\QueryException;

class FotoTipoHabitacion {
    private ContainerInterface $container;

    public function __construct(ContainerInterface $c){
        $this->container = $c;
    }

    public function create(Request $request, Response $response, array $args): Response {
        $datos = json_decode((string) $request->getBody(), true);
        $tipo = filter_var($datos['tipo_habitacion_id'] ?? '', FILTER_VALIDATE_INT);
        $url = (string) ($datos['foto_url'] ?? '');
        if ($tipo === false || $url === '') {
            return $this->json($response, ['error' => 'Datos de la foto incompletos.'], 422);
        }
        try {
            $eloquent = $this->container->get('eloquent');
            $fila = $eloquent->connection()->selectOne('CALL sp_crear_foto_tipo_habitacion(?, ?)', [$tipo, $url]);
        } catch (QueryException) {
            return $this->json($response, ['error' => 'No se pudo guardar la foto: el tipo de habitación no existe.'], 422);
        }
        return $this->json($response, ['data' => ['id' => (int) $fila->id]], 201);
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false) {
            return $this->json($response, ['error' => 'Foto no válida.'], 422);
        }
        $eloquent = $this->container->get('eloquent');
        $fila = $eloquent->connection()->selectOne('CALL sp_eliminar_foto_tipo_habitacion(?)', [$id]);
        if ((int) $fila->afectadas === 0) {
            return $this->json($response, ['error' => 'La foto no existe.'], 404);
        }
        return $this->json($response, ['data' => ['id' => $id, 'foto_url' => $fila->foto_url]], 200);
    }

    private function json(Response $response, array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=UTF-8')
            ->withStatus($status);
    }
}
