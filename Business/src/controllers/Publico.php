<?php
namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;
use App\Services\DataService;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use DateTimeImmutable;

class Publico {
    private const MAX_NOCHES = 30;
    private const MAX_HUESPEDES = 10;
    private const DIAS_TOURS = 60;

    public function __construct(private ContainerInterface $container){}

    public function tiposHabitacion(Request $request, Response $response, array $args): Response {
        return $this->reenviar($response, 'publico/tipos-habitacion');
    }

    public function disponibilidad(Request $request, Response $response, array $args): Response {
        $params = $request->getQueryParams();
        $entrada = DateTimeImmutable::createFromFormat('!Y-m-d', (string) ($params['entrada'] ?? ''));
        $salida = DateTimeImmutable::createFromFormat('!Y-m-d', (string) ($params['salida'] ?? ''));
        $huespedes = filter_var($params['huespedes'] ?? '', FILTER_VALIDATE_INT);
        if ($entrada === false || $salida === false) {
            return $this->json($response, ['error' => 'Indique las fechas de llegada y salida.'], 422);
        }
        if ($entrada < new DateTimeImmutable('today')) {
            return $this->json($response, ['error' => 'La fecha de llegada no puede ser anterior a hoy.'], 422);
        }
        if ($salida <= $entrada) {
            return $this->json($response, ['error' => 'La fecha de salida debe ser posterior a la de llegada.'], 422);
        }
        if ($entrada->diff($salida)->days > self::MAX_NOCHES) {
            return $this->json($response, ['error' => 'La estadía en línea es de máximo ' . self::MAX_NOCHES . ' noches.'], 422);
        }
        if ($huespedes === false || $huespedes < 1 || $huespedes > self::MAX_HUESPEDES) {
            return $this->json($response, ['error' => 'La cantidad de huéspedes debe estar entre 1 y ' . self::MAX_HUESPEDES . '.'], 422);
        }
        return $this->reenviar($response, 'publico/disponibilidad', [
            'entrada' => $entrada->format('Y-m-d'),
            'salida' => $salida->format('Y-m-d'),
            'huespedes' => $huespedes,
        ]);
    }

    public function tours(Request $request, Response $response, array $args): Response {
        $ahora = new DateTimeImmutable();
        return $this->reenviar($response, 'publico/tours', [
            'desde' => $ahora->format('Y-m-d H:i:s'),
            'hasta' => $ahora->modify('+' . self::DIAS_TOURS . ' days')->format('Y-m-d H:i:s'),
        ]);
    }

    public function tour(Request $request, Response $response, array $args): Response {
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['error' => 'Tour no válido.'], 422);
        }
        return $this->reenviar($response, 'publico/tours/' . $id);
    }

    public function fotosTour(Request $request, Response $response, array $args): Response {
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['error' => 'Tour no válido.'], 422);
        }
        return $this->reenviar($response, 'publico/tours/' . $id . '/fotos');
    }

    public function fotosTipoHabitacion(Request $request, Response $response, array $args): Response {
        $id = filter_var($args['id'] ?? '', FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['error' => 'Tipo de habitación no válido.'], 422);
        }
        return $this->reenviar($response, 'publico/tipos-habitacion/' . $id . '/fotos');
    }

    private function reenviar(Response $response, string $path, array $query = []): Response {
        try {
            $dataservice = $this->container->get(DataService::class);
            $upstream = $dataservice->get($path, $query);
            $response->getBody()->write((string) $upstream->getBody());
            return $response
                ->withHeader('Content-Type', $upstream->getHeaderLine('Content-Type') ? : 'application/json; charset=utf-8')
                ->withStatus($upstream->getStatusCode());
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException) {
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
