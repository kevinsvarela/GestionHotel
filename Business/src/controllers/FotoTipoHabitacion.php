<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Container\ContainerInterface;
use App\Services\DataService;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;

class FotoTipoHabitacion {

    private const TAMANO_MAXIMO = 2097152;
    private const TIPOS = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

    public function __construct(private ContainerInterface $container){}

    #El personal sube una foto de un tipo de habitación y queda publicada en el carrusel del sitio
    public function subir(Request $request, Response $response, array $args): Response {
        $foto = $request->getUploadedFiles()['foto'] ?? null;
        $datos = (array) $request->getParsedBody();
        $tipo = filter_var($datos['tipo_habitacion_id'] ?? '', FILTER_VALIDATE_INT);

        if ($tipo === false || $tipo < 1) {
            return $this->json($response, ['errors' => ['tipo_habitacion_id' => 'Indique el tipo de habitación de la foto.']], 400);
        }
        if (!$foto instanceof UploadedFileInterface || $foto->getError() !== UPLOAD_ERR_OK) {
            return $this->json($response, ['errors' => ['foto' => 'Debe adjuntar una foto de máximo 2 MB.']], 400);
        }
        if ($foto->getSize() === null || $foto->getSize() > self::TAMANO_MAXIMO) {
            return $this->json($response, ['errors' => ['foto' => 'La foto debe pesar máximo 2 MB.']], 400);
        }

        $imagen = @getimagesize((string) $foto->getStream()->getMetadata('uri'));
        $mime = is_array($imagen) ? $imagen['mime'] : '';
        if (!isset(self::TIPOS[$mime])) {
            return $this->json($response, ['errors' => ['foto' => 'La foto debe ser JPG, PNG o WEBP.']], 400);
        }

        $carpeta = $this->container->get('config')->fotos_habitaciones;
        if (!is_dir($carpeta) && !mkdir($carpeta, 0775, true)) {
            return $this->json($response, ['error' => 'No se pudo preparar la carpeta de fotos.'], 500);
        }

        try {
            $nombre = date('YmdHis') . '-' . bin2hex(random_bytes(6)) . '.' . self::TIPOS[$mime];
            $dataservice = $this->container->get(DataService::class);
            $upstream = $dataservice->post('fotos-tipo-habitacion', json_encode([
                'tipo_habitacion_id' => $tipo,
                'foto_url' => 'resources/habitaciones/' . $nombre,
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

    #Borra el registro y también el archivo de la carpeta de fotos
    public function eliminar(Request $request, Response $response, array $args): Response {
        try {
            $upstream = $this->container->get(DataService::class)->delete('fotos-tipo-habitacion/' . rawurlencode($args['id']));
            $respuesta = json_decode((string) $upstream->getBody(), true);
            $url = is_array($respuesta) ? ($respuesta['data']['foto_url'] ?? '') : '';
            if ($upstream->getStatusCode() === 200 && str_starts_with($url, 'resources/habitaciones/')) {
                $archivo = $this->container->get('config')->fotos_habitaciones . '/' . basename($url);
                if (is_file($archivo)) {
                    unlink($archivo);
                }
            }
            return $this->json($response, $respuesta, $upstream->getStatusCode());
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException $e) {
            $estado = $e->hasResponse() ? $e->getResponse()->getStatusCode() : 502;
            return $this->json($response, ['error' => 'No se pudo eliminar la foto.'], $estado === 404 ? 404 : 502);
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
