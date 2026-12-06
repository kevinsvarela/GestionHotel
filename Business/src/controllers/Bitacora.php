<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Services\DataService;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;

class Bitacora {

    public function __construct(private ContainerInterface $container){}

    public function filter(Request $request, Response $response, array $args): Response {
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);

        if($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100){
            return $this->json($response,
                ['error' => 'El offset debe ser mayor o igual 0 y el límite debe estar entre 1 y 100.'], 422);
        }

        $params = $request->getQueryParams();
        $query = [
            'usuario' => trim((string) ($params['usuario'] ?? '')),
            'modulo' => trim((string) ($params['modulo'] ?? '')),
            'accion' => trim((string) ($params['accion'] ?? '')),
            'resultado' => trim((string) ($params['resultado'] ?? '')),
            'desde' => trim((string) ($params['desde'] ?? '')),
            'hasta' => trim((string) ($params['hasta'] ?? '')),
        ];

        $errores = [];
        foreach (['desde', 'hasta'] as $campo) {
            if ($query[$campo] !== '') {
                $fecha = \DateTimeImmutable::createFromFormat('!Y-m-d', $query[$campo]);
                if ($fecha === false || $fecha->format('Y-m-d') !== $query[$campo]) {
                    $errores[$campo] = 'La fecha debe tener el formato AAAA-MM-DD.';
                }
            }
        }
        if ($errores !== []) {
            return $this->json($response, ['errors' => $errores], 400);
        }

        try {
            $dataservice = $this->container->get(DataService::class);
            $upstream = $dataservice->get('bitacora/filter/' . $offset . '/' . $limit, $query);

            $response->getBody()->write((string) $upstream->getBody());
            return $response
                ->withHeader(
                    'Content-Type', $upstream->getHeaderLine('Content-Type') ? : 'application/json; charset=utf-8')
                ->withStatus($upstream->getStatusCode());
        }catch (ConnectException){
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        }
        catch (RequestException){
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    private function json(Response $response, array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type','application/json; charset=utf-8')
            ->withStatus($status);
    }
}
