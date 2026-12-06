<?php
declare(strict_types=1);

namespace App\Services;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface as RequestHandler;
use Throwable;

#Registra en la bitácora toda acción que cambia datos (crear, modificar, cancelar, eliminar) y los inicios de sesión
final class BitacoraMiddleware implements MiddlewareInterface {
    #Nombre con el que se muestra cada módulo (primer segmento de la ruta después de /api)
    public const MODULOS = [
        'auth' => 'Sesión',
        'roles' => 'Roles',
        'usuarios' => 'Usuarios',
        'perfil' => 'Perfil',
        'tipos-habitacion' => 'Tipos de habitación',
        'servicios-habitacion' => 'Servicios',
        'habitaciones' => 'Habitaciones',
        'guias' => 'Guías',
        'idiomas' => 'Idiomas',
        'tours' => 'Tours',
        'tours-programados' => 'Programación de tours',
        'reservas-habitacion' => 'Reservas de hospedaje',
        'reservas-tour' => 'Reservas de tours',
        'fotos' => 'Fotos',
        'fotos-tipo-habitacion' => 'Fotos',
        'fotos-tour' => 'Fotos',
        'pagos' => 'Pagos',
        'servicios-incluidos' => 'Servicios',
        'idiomas-guia' => 'Guías',
    ];

    public function __construct(private DataService $dataService) {}

    public function process(Request $request, RequestHandler $handler): Response {
        $response = $handler->handle($request);

        try {
            $metodo = strtoupper($request->getMethod());
            $evento = self::describir($metodo, $request->getUri()->getPath());
            if ($evento !== null) {
                $this->registrar($request, $response, $metodo, $evento);
            }
        } catch (Throwable) {
            #Un fallo al escribir la bitácora nunca debe afectar la respuesta que recibe el usuario
        }

        return $response;
    }

    #Devuelve [accion, modulo, registro_id|null] o null cuando la petición no se registra (consultas, rutas públicas)
    public static function describir(string $metodo, string $ruta): ?array {
        if (!in_array($metodo, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return null;
        }

        $partes = array_values(array_filter(explode('/', trim($ruta, '/')), fn($p) => $p !== ''));
        if (count($partes) < 2 || $partes[0] !== 'api' || !isset(self::MODULOS[$partes[1]])) {
            return null;
        }

        $segmento = $partes[1];
        $modulo = self::MODULOS[$segmento];
        $tercero = $partes[2] ?? null;
        $cuarto = $partes[3] ?? null;
        $registroId = ($tercero !== null && ctype_digit($tercero)) ? $tercero : null;

        if ($segmento === 'auth') {
            return match ($tercero) {
                'login' => ['Inició sesión', $modulo, null],
                'loggout' => ['Cerró sesión', $modulo, $cuarto],
                'cambiar-clave' => ['Cambió su contraseña', $modulo, $cuarto],
                'registro' => ['Registró una cuenta', $modulo, null],
                default => null, #refresh-session ocurre solo y llenaría la bitácora
            };
        }

        if ($segmento === 'perfil') {
            return [$metodo === 'DELETE' ? 'Eliminó' : 'Modificó', $modulo, null];
        }

        #El correo con el comprobante que se manda al crear una reserva
        if ($cuarto === 'correo' && $metodo === 'POST') {
            return ['Envió comprobante', $modulo, $registroId];
        }

        $accion = match ($metodo) {
            'POST' => 'Creó',
            'PUT' => 'Modificó',
            'DELETE' => 'Eliminó',
            default => 'Modificó',
        };

        if ($metodo === 'PATCH') {
            $accion = match ($cuarto) {
                'cancelar' => 'Canceló',
                'anular' => 'Anuló',
                default => 'Modificó',
            };
        }

        #Las fotos propuestas por clientes se aprueban o rechazan con PATCH
        if ($segmento === 'fotos-tour' && $metodo === 'PATCH') {
            $accion = 'Resolvió';
        }

        return [$accion, $modulo, $registroId];
    }

    private function registrar(Request $request, Response $response, string $metodo, array $evento): void {
        [$accion, $modulo, $registroId] = $evento;
        $codigo = $response->getStatusCode();
        $ruta = $request->getUri()->getPath();

        $token = $request->getAttribute('token');
        $usuarioId = RolMiddleware::usuarioDe($request);
        $rolId = RolMiddleware::rolDe($request);
        $usuarioTexto = null;

        if ($usuarioId === 0) {
            #Inicio de sesión o registro: todavía no hay token, se usa lo que la persona escribió
            #Este middleware corre antes del que interpreta el cuerpo, por eso se lee el JSON directamente
            $request->getBody()->rewind();
            $datos = json_decode((string) $request->getBody(), true);
            $datos = is_array($datos) ? $datos : [];
            $usuarioTexto = trim((string) ($datos['username'] ?? $datos['email'] ?? '')) ?: null;
        }

        #Al crear algo, el id nuevo viene en la respuesta de la capa de datos
        if ($registroId === null && $metodo === 'POST' && $codigo < 300) {
            $cuerpo = $response->getBody();
            $cuerpo->rewind();
            $json = json_decode((string) $cuerpo, true);
            $cuerpo->rewind();
            $id = is_array($json) ? ($json['data']['id'] ?? $json['id'] ?? null) : null;
            $registroId = is_scalar($id) ? (string) $id : null;
        }

        $servidor = $request->getServerParams();
        $registro = [
            'fecha_hora' => date('Y-m-d H:i:s'),
            'accion' => $accion,
            'modulo' => $modulo,
            'registro_id' => $registroId,
            'metodo_http' => $metodo,
            'ruta' => mb_substr($ruta, 0, 200),
            'resultado' => $codigo < 400 ? 'EXITO' : 'FALLO',
            'codigo_http' => $codigo,
            'ip' => $servidor['REMOTE_ADDR'] ?? null,
        ];
        if ($usuarioId > 0) {
            $registro['usuario_id'] = $usuarioId;
            $registro['rol_id'] = $rolId > 0 ? $rolId : null;
        } elseif ($usuarioTexto !== null) {
            $registro['usuario_texto'] = $usuarioTexto;
        }

        $this->dataService->post('bitacora', json_encode($registro, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
    }
}
