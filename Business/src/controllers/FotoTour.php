<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Container\ContainerInterface;
use App\Services\DataService;
use App\Services\RolMiddleware;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;

class FotoTour {

    private const TAMANO_MAXIMO = 2097152;
    private const TIPOS = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

    public function __construct(private ContainerInterface $container){}

    #El cliente sube una foto de un tour: queda pendiente hasta que el personal la apruebe
    public function subir(Request $request, Response $response, array $args): Response {
        $foto = $request->getUploadedFiles()['foto'] ?? null;
        $datos = (array) $request->getParsedBody();
        $tour = filter_var($datos['tour_id'] ?? '', FILTER_VALIDATE_INT);

        if ($tour === false || $tour < 1) {
            return $this->json($response, ['errors' => ['tour_id' => 'Indique el tour de la foto.']], 400);
        }
        if (!$foto instanceof UploadedFileInterface || $foto->getError() !== UPLOAD_ERR_OK) {
            return $this->json($response, ['errors' => ['foto' => 'Debe adjuntar una foto de máximo 2 MB.']], 400);
        }
        if ($foto->getSize() === null || $foto->getSize() > self::TAMANO_MAXIMO) {
            return $this->json($response, ['errors' => ['foto' => 'La foto debe pesar máximo 2 MB.']], 400);
        }

        $imagen = @getimagesize((string) $foto->getStream()->getMetadata('uri'));
        $tipo = is_array($imagen) ? $imagen['mime'] : '';
        if (!isset(self::TIPOS[$tipo])) {
            return $this->json($response, ['errors' => ['foto' => 'La foto debe ser JPG, PNG o WEBP.']], 400);
        }

        $carpeta = $this->container->get('config')->fotos_tours;
        if (!is_dir($carpeta) && !mkdir($carpeta, 0775, true)) {
            return $this->json($response, ['error' => 'No se pudo preparar la carpeta de fotos.'], 500);
        }

        try {
            $nombre = date('YmdHis') . '-' . bin2hex(random_bytes(6)) . '.' . self::TIPOS[$tipo];
            $dataservice = $this->container->get(DataService::class);
            $upstream = $dataservice->post('fotos-tour', json_encode([
                'tour_id' => $tour,
                'usuario_id' => RolMiddleware::usuarioDe($request),
                'foto_url' => 'resources/tours/' . $nombre,
            ], JSON_THROW_ON_ERROR));
            $respuesta = json_decode((string) $upstream->getBody(), true);
            if ($upstream->getStatusCode() === 201) {
                $foto->moveTo($carpeta . '/' . $nombre);
            }
            return $this->json($response, $respuesta, $upstream->getStatusCode());
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException $e) {
            $estado = $e->hasResponse() ? $e->getResponse()->getStatusCode() : 502;
            return $this->json($response, ['error' => 'No se pudo guardar la foto.'], $estado === 422 ? 422 : 502);
        }
    }

    public function pendientes(Request $request, Response $response, array $args): Response {
        try {
            $upstream = $this->container->get(DataService::class)->get('fotos-tour/pendientes');
            return $this->json($response, json_decode((string) $upstream->getBody(), true), $upstream->getStatusCode());
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    public function resolver(Request $request, Response $response, array $args): Response {
        $datos = json_decode((string) $request->getBody(), true);
        $estado = is_array($datos) ? ($datos['estado'] ?? '') : '';
        if (!in_array($estado, ['APROBADA', 'RECHAZADA'], true)) {
            return $this->json($response, ['errors' => ['estado' => 'El estado debe ser APROBADA o RECHAZADA.']], 400);
        }
        try {
            $upstream = $this->container->get(DataService::class)->put(
                'fotos-tour/' . rawurlencode($args['id']), json_encode(['estado' => $estado], JSON_THROW_ON_ERROR));
            return $this->json($response, json_decode((string) $upstream->getBody(), true), $upstream->getStatusCode());
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException $e) {
            $estadoHttp = $e->hasResponse() ? $e->getResponse()->getStatusCode() : 502;
            return $this->json($response, ['error' => 'No se pudo actualizar la foto.'], $estadoHttp === 404 ? 404 : 502);
        }
    }

    private function json(Response $response, ?array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload ?? [],
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type','application/json; charset=utf-8')
            ->withStatus($status);
    }
}
