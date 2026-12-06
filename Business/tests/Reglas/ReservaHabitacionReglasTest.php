<?php
declare(strict_types=1);

namespace App\Tests\Reglas;

use App\Services\DataService;
use App\Validators\ReglaNegocioException;
use App\Validators\ReservaHabitacionValidator;
use DateTimeImmutable;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Psr7\Response;
use PHPUnit\Framework\TestCase;
use Psr\Http\Message\RequestInterface;
use ReflectionProperty;

final class ReservaHabitacionReglasTest extends TestCase
{
    private ReservaHabitacionValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new ReservaHabitacionValidator();
    }

    public function testCalculatesTheTotalForEachNight(): void
    {
        $datos = $this->dataService($this->habitacionLibre([]));

        $reserva = $this->validator->aplicarReglas($datos, $this->reserva('+10 days', '+13 days'));

        self::assertSame(45000.0, $reserva['precio_noche']);
        self::assertSame(135000.0, $reserva['total']);
    }

    public function testRejectsDatesThatOverlapAnotherReservation(): void
    {
        $datos = $this->dataService($this->habitacionLibre([
            ['id' => 9, 'codigo' => 'RH-0009', 'estado' => 'CONFIRMADA', 'fecha_entrada' => '2027-01-10', 'fecha_salida' => '2027-01-12'],
        ]));

        $error = $this->capturar(fn () => $this->validator->aplicarReglas($datos, $this->reserva('+10 days', '+13 days')));

        self::assertSame(409, $error->getStatus());
        self::assertStringContainsString('RH-0009', $error->getMessage());
    }

    public function testACancelledReservationDoesNotBlockTheRoom(): void
    {
        $datos = $this->dataService($this->habitacionLibre([
            ['id' => 9, 'codigo' => 'RH-0009', 'estado' => 'CANCELADA', 'fecha_entrada' => '2027-01-10', 'fecha_salida' => '2027-01-12'],
        ]));

        $reserva = $this->validator->aplicarReglas($datos, $this->reserva('+10 days', '+12 days'));

        self::assertSame(90000.0, $reserva['total']);
    }

    public function testANoShowReservationDoesNotBlockTheRoom(): void
    {
        $datos = $this->dataService($this->habitacionLibre([
            ['id' => 9, 'codigo' => 'RH-0009', 'estado' => 'NO_SE_PRESENTO', 'fecha_entrada' => '2027-01-10', 'fecha_salida' => '2027-01-12'],
        ]));

        $reserva = $this->validator->aplicarReglas($datos, $this->reserva('+10 days', '+12 days'));

        self::assertSame(90000.0, $reserva['total']);
    }

    public function testRejectsMoreGuestsThanTheRoomCapacity(): void
    {
        $datos = $this->dataService($this->habitacionLibre([]));
        $reserva = $this->reserva('+10 days', '+12 days');
        $reserva['huespedes'] = 3;

        $error = $this->capturar(fn () => $this->validator->aplicarReglas($datos, $reserva));

        self::assertSame(400, $error->getStatus());
    }

    public function testRejectsARoomUnderMaintenance(): void
    {
        $rutas = $this->habitacionLibre([]);
        $rutas['habitaciones/5']['data']['estado'] = 'MANTENIMIENTO';
        $datos = $this->dataService($rutas);

        $error = $this->capturar(fn () => $this->validator->aplicarReglas($datos, $this->reserva('+10 days', '+12 days')));

        self::assertSame(409, $error->getStatus());
    }

    public function testRejectsACheckoutBeforeTheCheckin(): void
    {
        $datos = $this->dataService([]);

        $error = $this->capturar(fn () => $this->validator->aplicarReglas($datos, $this->reserva('+12 days', '+10 days')));

        self::assertSame(400, $error->getStatus());
    }

    private function reserva(string $entrada, string $salida): array
    {
        return [
            'habitacion_id' => 5,
            'huespedes' => 2,
            'fecha_entrada' => (new DateTimeImmutable($entrada))->format('Y-m-d'),
            'fecha_salida' => (new DateTimeImmutable($salida))->format('Y-m-d'),
        ];
    }

    private function habitacionLibre(array $reservas): array
    {
        return [
            'habitaciones/5' => ['data' => ['id' => 5, 'tipo_habitacion_id' => 2, 'estado' => 'DISPONIBLE']],
            'tipos-habitacion/2' => ['data' => ['id' => 2, 'activo' => 1, 'capacidad' => 2, 'precio_noche' => 45000]],
            'reservas-habitacion/filter/0/100' => ['data' => $reservas, 'pagination' => ['offset' => 0, 'limit' => 100, 'total' => count($reservas)]],
        ];
    }

    private function capturar(callable $accion): ReglaNegocioException
    {
        try {
            $accion();
        } catch (ReglaNegocioException $error) {
            return $error;
        }
        self::fail('Se esperaba una ReglaNegocioException.');
    }

    private function dataService(array $rutas): DataService
    {
        $responder = function (RequestInterface $request) use ($rutas): Response {
            $ruta = preg_replace('#^/?(api/)?#', '', $request->getUri()->getPath());
            if (!array_key_exists($ruta, $rutas)) {
                return new Response(404, ['Content-Type' => 'application/json'], '{"error":"No encontrado"}');
            }
            return new Response(200, ['Content-Type' => 'application/json'], json_encode($rutas[$ruta], JSON_THROW_ON_ERROR));
        };
        $servicio = new DataService((object) ['api_data' => 'http://datos/api', 'timeout' => 1]);
        $cliente = new Client([
            'base_uri' => 'http://datos/api/',
            'http_errors' => false,
            'handler' => HandlerStack::create(new MockHandler(array_fill(0, 20, $responder))),
        ]);
        (new ReflectionProperty(DataService::class, 'client'))->setValue($servicio, $cliente);
        return $servicio;
    }
}
