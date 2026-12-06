<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Container\ContainerInterface;
use App\Services\DataService;
use App\Services\RolMiddleware;
use App\Validators\UsuarioValidator;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;

#Perfil del cliente que inició sesión: ve y edita sus propios datos y su foto
class Perfil {

    private const TAMANO_MAXIMO = 2097152;
    private const TIPOS = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    private const PREFIJO_FOTO = 'resources/profile/';
    private const CAMPOS = ['nombre', 'apellidos', 'username', 'email', 'telefono'];

    public function __construct(private ContainerInterface $container){}

    public function read(Request $request, Response $response, array $args): Response {
        try {
            $usuario = $this->container->get(DataService::class)->obtener('usuarios/' . RolMiddleware::usuarioDe($request));
            if ($usuario === null) {
                return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
            }
            return $this->json($response, ['data' => $this->publico($usuario['data'])], 200);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos'], 502);
        }
    }

    public function update(Request $request, Response $response, array $args): Response {
        $datos = json_decode((string) $request->getBody(), true);
        if (!is_array($datos)) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido']], 400);
        }

        #Solo se aceptan estos datos: la cédula, el rol, la contraseña y el estado no se tocan desde aquí
        $cambios = [];
        foreach (self::CAMPOS as $campo) {
            if (array_key_exists($campo, $datos)) {
                $cambios[$campo] = is_string($datos[$campo]) ? trim($datos[$campo]) : $datos[$campo];
            }
        }
        if (isset($cambios['email']) && is_string($cambios['email'])) {
            $cambios['email'] = mb_strtolower($cambios['email']);
        }
        if ($cambios === []) {
            return $this->json($response, ['errors' => ['body' => 'No hay datos para actualizar.']], 400);
        }

        $errores = (new UsuarioValidator())->validate($cambios + ['rol_id' => RolMiddleware::CLIENTE], true);
        if (array_key_exists('username', $cambios) && ($cambios['username'] === '' || $cambios['username'] === null)) {
            $errores['username'] = 'El nombre de usuario es obligatorio.';
        }
        if ($errores !== []) {
            return $this->json($response, ['errors' => $errores], 400);
        }

        try {
            $upstream = $this->container->get(DataService::class)->put(
                'usuarios/' . RolMiddleware::usuarioDe($request), json_encode($cambios, JSON_THROW_ON_ERROR));
            if ($upstream->getStatusCode() !== 200) {
                return $this->json($response, json_decode((string) $upstream->getBody(), true), $upstream->getStatusCode());
            }
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo guardar el perfil'], 502);
        }
        return $this->read($request, $response, $args);
    }

    public function subirFoto(Request $request, Response $response, array $args): Response {
        $foto = $request->getUploadedFiles()['foto'] ?? null;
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

        $carpeta = $this->container->get('config')->fotos_perfiles;
        if (!is_dir($carpeta) && !mkdir($carpeta, 0775, true)) {
            return $this->json($response, ['error' => 'No se pudo preparar la carpeta de fotos.'], 500);
        }

        try {
            $usuarioId = RolMiddleware::usuarioDe($request);
            $service = $this->container->get(DataService::class);
            $anterior = $service->obtener('usuarios/' . $usuarioId)['data']['foto_url'] ?? null;

            $nombre = $usuarioId . '-' . bin2hex(random_bytes(6)) . '.' . self::TIPOS[$tipo];
            $upstream = $service->put('usuarios/' . $usuarioId,
                json_encode(['foto_url' => 'resources/profile/' . $nombre], JSON_THROW_ON_ERROR));
            if ($upstream->getStatusCode() !== 200) {
                return $this->json($response, ['error' => 'No se pudo guardar la foto.'], 502);
            }
            $foto->moveTo($carpeta . '/' . $nombre);
            $this->borrarArchivo($anterior);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo guardar la foto.'], 502);
        }
        return $this->read($request, $response, $args);
    }

    public function quitarFoto(Request $request, Response $response, array $args): Response {
        try {
            $usuarioId = RolMiddleware::usuarioDe($request);
            $service = $this->container->get(DataService::class);
            $anterior = $service->obtener('usuarios/' . $usuarioId)['data']['foto_url'] ?? null;
            $upstream = $service->put('usuarios/' . $usuarioId, json_encode(['foto_url' => ''], JSON_THROW_ON_ERROR));
            if ($upstream->getStatusCode() !== 200) {
                return $this->json($response, ['error' => 'No se pudo quitar la foto.'], 502);
            }
            $this->borrarArchivo($anterior);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo quitar la foto.'], 502);
        }
        return $this->read($request, $response, $args);
    }

    #Solo se borran las fotos de perfil que subió el propio sistema
    private function borrarArchivo(?string $url): void {
        if ($url === null || !str_starts_with($url, self::PREFIJO_FOTO) || str_contains($url, '..')) {
            return;
        }
        $ruta = $this->container->get('config')->fotos_perfiles . '/' . substr($url, strlen(self::PREFIJO_FOTO));
        if (is_file($ruta)) {
            @unlink($ruta);
        }
    }

    private function publico(array $usuario): array {
        return array_intersect_key($usuario,
            array_flip(['id', 'nombre', 'apellidos', 'identificacion', 'email', 'username', 'telefono', 'foto_url']));
    }

    private function json(Response $response, ?array $payload, int $status): Response{
        $response->getBody()->write(json_encode($payload ?? [],
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type','application/json; charset=utf-8')
            ->withStatus($status);
    }
}
