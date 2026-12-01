<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Container\ContainerInterface;

class Foto {

    private const TAMANO_MAXIMO = 2097152;
    private const TIPOS = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

    public function __construct(private ContainerInterface $container){}

    public function subir(Request $request, Response $response, array $args): Response {
        $archivos = $request->getUploadedFiles();
        $foto = $archivos['foto'] ?? null;

        if (!$foto instanceof UploadedFileInterface || $foto->getError() !== UPLOAD_ERR_OK) {
            return $this->json($response, ['errors' => ['foto' => 'Debe adjuntar una foto de máximo 2 MB.']], 400);
        }

        if ($foto->getSize() === null || $foto->getSize() > self::TAMANO_MAXIMO) {
            return $this->json($response, ['errors' => ['foto' => 'La foto debe pesar máximo 2 MB.']], 400);
        }

        $ruta = (string) $foto->getStream()->getMetadata('uri');
        $imagen = @getimagesize($ruta);
        $tipo = is_array($imagen) ? $imagen['mime'] : '';

        if (!isset(self::TIPOS[$tipo])) {
            return $this->json($response, ['errors' => ['foto' => 'La foto debe ser JPG, PNG o WEBP.']], 400);
        }

        $carpeta = $this->container->get('config')->fotos;
        if (!is_dir($carpeta) && !mkdir($carpeta, 0775, true)) {
            return $this->json($response, ['error' => 'No se pudo preparar la carpeta de fotos.'], 500);
        }

        $nombre = date('YmdHis') . '-' . bin2hex(random_bytes(6)) . '.' . self::TIPOS[$tipo];
        $foto->moveTo($carpeta . '/' . $nombre);

        return $this->json($response, ['data' => ['foto_url' => 'resources/fotos/' . $nombre]], 201);
    }

    private function json(Response $response, array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type','application/json; charset=utf-8')
            ->withStatus($status);
    }

}
