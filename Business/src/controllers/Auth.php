<?php

declare(strict_types=1);

namespace App\controllers;

use App\Services\DataService;
use App\Services\RolMiddleware;
use App\Validators\UsuarioValidator;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Auth extends Tokens {
    public function __construct(ContainerInterface $container) {
        parent::__construct($container);
    }

    public function login(Request $request, Response $response): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $username = trim((string) ($data['username'] ?? ''));
        $email = trim((string) ($data['email'] ?? ''));
        $password = (string) ($data['password'] ?? '');

        if (($username === '') === ($email === '') || $password === '') {
            return $this->json($response, [
                'error' => 'Debe enviar username o email, y la contraseña.',
            ], 422);
        }

        $credentialsRequest = ['password' => $password];
        if ($username !== '') {
            $credentialsRequest['username'] = $username;
        } else {
            $credentialsRequest['email'] = $email;
        }

        try {
            $service = $this->container->get(DataService::class);
            $upstream = $service->post(
                '/auth/credentials',
                json_encode($credentialsRequest, JSON_THROW_ON_ERROR)
            );

            if ($upstream->getStatusCode() === 401) {
                return $this->json($response, ['error' => 'Credenciales inválidas.'], 401);
            }
            if ($upstream->getStatusCode() !== 200) {
                return $this->json($response, [
                    'error' => 'No se pudieron validar las credenciales.',
                ], 502);
            }

            $credentials = json_decode((string) $upstream->getBody(), true);
            if (!is_array($credentials)
                || !isset($credentials['id'], $credentials['email'], $credentials['rol_id'])) {
                return $this->json($response, [
                    'error' => 'El servicio de datos devolvió una respuesta inválida.',
                ], 502);
            }

            $tokens = $this->generateTokens($credentials);
            $this->saveRefreshToken((string) $credentials['id'], $tokens['tkRef']);

            return $this->json($response, $tokens, 200);
        } catch (ConnectException) {
            return $this->json($response, [
                'error' => 'El servicio de datos no está disponible.',
            ], 502);
        } catch (RequestException) {
            return $this->json($response, [
                'error' => 'No se pudo completar el inicio de sesión.',
            ], 502);
        }
    }

    public function loggout(Request $request, Response $response, array $args): Response {
        if ((string) RolMiddleware::usuarioDe($request) !== (string) ($args['id'] ?? '')) {
            return $this->json($response, ['error' => 'Solo puede cerrar su propia sesión.'], 403);
        }

        try {
            $this->saveRefreshToken((string) $args['id'], '');
            return $this->json($response, ['message' => 'Sesión cerrada correctamente.'], 200);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo cerrar la sesión.'], 502);
        }
    }

    public function cambiarClave(Request $request, Response $response, array $args): Response {
        if ((string) RolMiddleware::usuarioDe($request) !== (string) ($args['id'] ?? '')) {
            return $this->json($response, ['error' => 'Solo puede cambiar su propia contraseña.'], 403);
        }
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $actual = (string) ($data['actual'] ?? '');
        $nueva = (string) ($data['nueva'] ?? '');
        if ($actual === '') {
            return $this->json($response, ['errors' => ['actual' => 'La contraseña actual es requerida.']], 400);
        }
        $errors = (new UsuarioValidator())->validate(['password' => $nueva], true);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 400);
        }
        if ($nueva === $actual) {
            return $this->json($response, ['errors' => ['password' => 'La contraseña nueva debe ser distinta a la actual.']], 400);
        }
        try {
            $service = $this->container->get(DataService::class);
            $usuario = $service->obtener('usuarios/' . rawurlencode($args['id']));
            if ($usuario === null || !isset($usuario['data']['username'])) {
                return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
            }
            $verificacion = $service->post('/auth/credentials', json_encode([
                'username' => $usuario['data']['username'],
                'password' => $actual,
            ], JSON_THROW_ON_ERROR));
            if ($verificacion->getStatusCode() === 401) {
                return $this->json($response, ['errors' => ['actual' => 'La contraseña actual no es correcta.']], 400);
            }
            if ($verificacion->getStatusCode() !== 200) {
                return $this->json($response, ['error' => 'No se pudo validar la contraseña actual.'], 502);
            }
            $upstream = $service->put('usuarios/' . rawurlencode($args['id']),
                json_encode(['password' => $nueva], JSON_THROW_ON_ERROR));
            if ($upstream->getStatusCode() !== 200) {
                return $this->json($response, ['error' => 'No se pudo cambiar la contraseña.'], $upstream->getStatusCode());
            }
            return $this->json($response, ['message' => 'Contraseña actualizada correctamente.'], 200);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo cambiar la contraseña.'], 502);
        }
    }

    public function registro(Request $request, Response $response): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $telefono = trim((string) ($data['telefono'] ?? ''));
        $usuario = [
            'rol_id' => RolMiddleware::CLIENTE,
            'nombre' => trim((string) ($data['nombre'] ?? '')),
            'apellidos' => trim((string) ($data['apellidos'] ?? '')),
            'identificacion' => trim((string) ($data['identificacion'] ?? '')),
            'email' => strtolower(trim((string) ($data['email'] ?? ''))),
            'telefono' => $telefono === '' ? null : $telefono,
            'username' => trim((string) ($data['username'] ?? '')),
            'password' => (string) ($data['password'] ?? ''),
            'activo' => 1,
        ];
        $errors = (new UsuarioValidator())->validate($usuario);
        if ($usuario['username'] === '') {
            $errors['username'] = 'El nombre de usuario es obligatorio.';
        }
        if ($usuario['password'] === '') {
            $errors['password'] = 'La contraseña es obligatoria.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 400);
        }
        try {
            $service = $this->container->get(DataService::class);
            $upstream = $service->post('usuarios', json_encode($usuario, JSON_THROW_ON_ERROR));
            $respuesta = json_decode((string) $upstream->getBody(), true);
            if ($upstream->getStatusCode() === 409) {
                $existente = $this->clienteSinCuenta($service, $usuario['email'], $usuario['identificacion']);
                if ($existente !== null) {
                    return $this->activarCuenta($response, $service, (int) $existente['id'], $usuario['username'], $usuario['password']);
                }
                $mensaje = (string) ($respuesta['error'] ?? 'Ya existe una cuenta con esos datos.');
                if (stripos($mensaje, 'identificación') !== false || stripos($mensaje, 'email') !== false) {
                    $mensaje .= ' Si ya se hospedó con nosotros, escriba el mismo correo y la misma identificación que dio en recepción. Si ya tiene cuenta, inicie sesión.';
                }
                return $this->json($response, ['error' => $mensaje], 409);
            }
            if ($upstream->getStatusCode() < 200 || $upstream->getStatusCode() >= 300) {
                return $this->json($response, is_array($respuesta) ? $respuesta : ['error' => 'No se pudo crear la cuenta.'], $upstream->getStatusCode());
            }
            return $this->json($response, ['message' => 'Cuenta creada. Ya puede iniciar sesión.'], 201);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo crear la cuenta.'], 502);
        }
    }

    private function clienteSinCuenta(DataService $service, string $email, string $identificacion): ?array {
        $candidatos = $service->obtenerTodos('usuarios', ['email' => $email, 'rol_id' => RolMiddleware::CLIENTE]);
        foreach ($candidatos as $candidato) {
            $mismoEmail = strtolower(trim((string) $candidato['email'])) === $email;
            $mismaIdentificacion = strtoupper(trim((string) ($candidato['identificacion'] ?? ''))) === strtoupper($identificacion);
            $sinCuenta = trim((string) ($candidato['username'] ?? '')) === '';
            if ($mismoEmail && $mismaIdentificacion && $sinCuenta && (int) $candidato['activo'] === 1) {
                return $candidato;
            }
        }
        return null;
    }

    private function activarCuenta(Response $response, DataService $service, int $id, string $username, string $password): Response {
        $upstream = $service->put('usuarios/' . $id, json_encode(['username' => $username, 'password' => $password], JSON_THROW_ON_ERROR));
        if ($upstream->getStatusCode() === 200) {
            return $this->json($response, ['message' => 'Encontramos sus datos de una estadía anterior y activamos su acceso en línea. Ya puede iniciar sesión.'], 201);
        }
        $respuesta = json_decode((string) $upstream->getBody(), true);
        return $this->json($response, ['error' => (string) ($respuesta['error'] ?? 'No se pudo activar la cuenta.')], $upstream->getStatusCode());
    }

    public function refreshSession(Request $request, Response $response, array $args): Response {
        $body = $request->getParsedBody();
        $tkRef = is_array($body) ? ($body['tkRef'] ?? null) : null;

        if (!is_string($tkRef) || $tkRef === '') {
            return $this->json($response, ['error' => 'El token de refresco es obligatorio.'], 422);
        }

        try {
            $credenciales = $this->verifyRefreshToken((string) $args['id'], $tkRef);
            if ($credenciales === null) {
                return $this->json($response, ['error' => 'Token de refresco inválido.'], 401);
            }

            $tokens = $this->generateTokens($credenciales);
            $this->saveRefreshToken((string) $credenciales['id'], $tokens['tkRef']);

            return $this->json($response, $tokens, 200);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo refrescar la sesión.'], 502);
        }
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
        ));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
