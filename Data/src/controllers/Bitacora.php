<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

class Bitacora {
    private ContainerInterface $container;

    public function __construct(ContainerInterface $c){
        $this->container = $c;
    }

    public function create(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        $errors = [];
        $fechaHora = trim((string) ($data['fecha_hora'] ?? ''));
        $accion = trim((string) ($data['accion'] ?? ''));
        $modulo = trim((string) ($data['modulo'] ?? ''));
        $metodoHttp = trim((string) ($data['metodo_http'] ?? ''));
        $ruta = trim((string) ($data['ruta'] ?? ''));
        $resultado = trim((string) ($data['resultado'] ?? ''));
        $codigoHttp = filter_var($data['codigo_http'] ?? '', FILTER_VALIDATE_INT);
        $usuarioId = isset($data['usuario_id']) ? filter_var($data['usuario_id'], FILTER_VALIDATE_INT) : null;
        $rolId = isset($data['rol_id']) ? filter_var($data['rol_id'], FILTER_VALIDATE_INT) : null;
        $usuarioTexto = trim((string) ($data['usuario_texto'] ?? ''));
        $registroId = trim((string) ($data['registro_id'] ?? ''));
        $ip = trim((string) ($data['ip'] ?? ''));

        if (\DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $fechaHora) === false) {
            $errors['fecha_hora'] = 'Es obligatoria y debe tener el formato AAAA-MM-DD HH:MM:SS.';
        }
        if ($accion === '' || mb_strlen($accion) > 40) {
            $errors['accion'] = 'Es obligatoria y debe tener máximo 40 caracteres.';
        }
        if ($modulo === '' || mb_strlen($modulo) > 40) {
            $errors['modulo'] = 'Es obligatorio y debe tener máximo 40 caracteres.';
        }
        if ($metodoHttp === '' || mb_strlen($metodoHttp) > 10) {
            $errors['metodo_http'] = 'Es obligatorio.';
        }
        if ($ruta === '' || mb_strlen($ruta) > 200) {
            $errors['ruta'] = 'Es obligatoria y debe tener máximo 200 caracteres.';
        }
        if (!in_array($resultado, ['EXITO', 'FALLO'], true)) {
            $errors['resultado'] = 'Debe ser EXITO o FALLO.';
        }
        if ($codigoHttp === false || $codigoHttp < 100 || $codigoHttp > 599) {
            $errors['codigo_http'] = 'Debe ser un código HTTP válido.';
        }
        if ($usuarioId === false || $rolId === false) {
            $errors['usuario'] = 'El usuario y el rol deben ser ids válidos.';
        }

        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $eloquent = $this->container->get('eloquent');
        $eloquent->connection()->statement(
            'CALL sp_registrar_bitacora(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $fechaHora,
                $usuarioId,
                $usuarioTexto !== '' ? mb_substr($usuarioTexto, 0, 150) : null,
                $rolId,
                $accion,
                $modulo,
                $registroId !== '' ? mb_substr($registroId, 0, 30) : null,
                $metodoHttp,
                $ruta,
                $resultado,
                $codigoHttp,
                $ip !== '' ? $ip : null,
            ]
        );

        return $this->json($response, ['message' => 'Acción registrada en la bitácora.'], 201);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');

        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);

        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, [
                'error' => 'El offset debe ser mayor o igual a 0 y el límite debe estar entre 1 y 100.'],
                422);
        }

        $params = $request->getQueryParams();
        $usuario = trim((string) ($params['usuario'] ?? ''));
        $modulo = trim((string) ($params['modulo'] ?? ''));
        $accion = trim((string) ($params['accion'] ?? ''));
        $resultado = trim((string) ($params['resultado'] ?? ''));
        $desde = trim((string) ($params['desde'] ?? ''));
        $hasta = trim((string) ($params['hasta'] ?? ''));

        $filas = $eloquent->connection()->select(
            'CALL sp_filtrar_bitacora(?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $usuario !== '' ? $usuario : null,
                $modulo !== '' ? $modulo : null,
                $accion !== '' ? $accion : null,
                $resultado !== '' ? $resultado : null,
                $desde !== '' ? $desde : null,
                $hasta !== '' ? $hasta : null,
                $offset,
                $limit,
            ]
        );

        $total = $filas !== [] ? (int) $filas[0]->total_registros : 0;
        foreach ($filas as $fila) {
            unset($fila->total_registros);
        }

        return $this->json($response, [
            'data' => $filas,
            'pagination' => ['offset' => $offset, 'limit' => $limit, 'total' => $total],
        ], 200);
    }

    private function json(Response $response, array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=UTF-8')
            ->withStatus($status);
    }
}
