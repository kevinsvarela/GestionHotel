<?php
declare(strict_types=1);

namespace App\Tests\Reglas;

use App\Services\DataService;
use App\Validators\ReglaNegocioException;
use App\Validators\ReservaTourValidator;
use DateTimeImmutable;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Psr7\Response;
use PHPUnit\Framework\TestCase;
use Psr\Http\Message\RequestInterface;
use ReflectionProperty;

final class ReservaTourReglasTest extends TestCase
{
    private ReservaTourValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new ReservaTourValidator();
    }

    public function testCalculatesTheTotalWithTheTourPrice(): void
    {
        $datos = $this->dataService([
            'tours-programados/7' => ['data' => $this->salida(10)],
            'reservas-tour/filter/0/100' => $this->pagina([['id' => 1, 'estado' => 'CONFIRMADA', 'personas' => 3]]),
            'tours/3' => ['data' => ['id' => 3, 'precio_persona' => 22000]],
        ]);

        $reserva = $this->validator->aplicarReglas($datos, ['tour_programado_id' => 7, 'personas' => 2]);

        self::assertSame(22000.0, $reserva['precio_persona']);
        self::assertSame(44000.0, $reserva['total']);
    }

    public function testRejectsWhenThereIsNotEnoughSpace(): void
    {
        $datos = $this->dataService([
            'tours-programados/7' => ['data' => $this->salida(5)],
            'reservas-tour/filter/0/100' => $this->pagina([['id' => 1, 'estado' => 'CONFIRMADA', 'personas' => 4]]),
        ]);

        $error = $this->capturar(fn () => $this->validator->aplicarReglas($datos, ['tour_programado_id' => 7, 'personas' => 2]));

        self::assertSame(409, $error->getStatus());
        self::assertStringContainsString('Solo quedan 1 espacios', $error->getMessage());
    }

    public function testCancelledReservationsDoNotTakeSpace(): void
    {
        $datos = $this->dataService([
            'tours-programados/7' => ['data' => $this->salida(5)],
            'reservas-tour/filter/0/100' => $this->pagina([['id' => 1, 'estado' => 'CANCELADA', 'personas' => 4]]),
            'tours/3' => ['data' => ['id' => 3, 'precio_persona' => 10000]],
        ]);

        $reserva = $this->validator->aplicarReglas($datos, ['tour_programado_id' => 7, 'personas' => 5]);

        self::assertSame(50000.0, $reserva['total']);
    }

    public function testRejectsATourThatAlreadyStarted(): void
    {
        $datos = $this->dataService([
            'tours-programados/7' => ['data' => $this->salida(10, '-1 day')],
        ]);

        $error = $this->capturar(fn () => $this->validator->aplicarReglas($datos, ['tour_programado_id' => 7, 'personas' => 1]));

        self::assertSame(409, $error->getStatus());
    }

    public function testRejectsAScheduledTourThatDoesNotExist(): void
    {
        $datos = $this->dataService([]);

        $error = $this->capturar(fn () => $this->validator->aplicarReglas($datos, ['tour_programado_id' => 99, 'personas' => 1]));

        self::assertSame(422, $error->getStatus());
    }

    public function testKeepsThePriceWhenEditingWithoutChangingTheTour(): void
    {
        $datos = $this->dataService([
            'tours-programados/7' => ['data' => $this->salida(3)],
            'reservas-tour/filter/0/100' => $this->pagina([['id' => 1, 'estado' => 'CONFIRMADA', 'personas' => 2]]),
        ]);
        $anterior = ['id' => 1, 'tour_programado_id' => 7, 'personas' => 2, 'precio_persona' => 20000];

        $reserva = $this->validator->aplicarReglas($datos, ['id' => 1, 'tour_programado_id' => 7, 'personas' => 3], $anterior);

        self::assertSame(20000.0, $reserva['precio_persona']);
        self::assertSame(60000.0, $reserva['total']);
    }

    private function salida(int $cupo, string $cuando = '+5 days'): array
    {
        return [
            'id' => 7,
            'tour_id' => 3,
            'estado' => 'PROGRAMADO',
            'fecha_hora_inicio' => (new DateTimeImmutable($cuando))->format('Y-m-d H:i:s'),
            'cupo' => $cupo,
        ];
    }

    private function pagina(array $registros): array
    {
        return ['data' => $registros, 'pagination' => ['offset' => 0, 'limit' => 100, 'total' => count($registros)]];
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
