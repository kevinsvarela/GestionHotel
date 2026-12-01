<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\ServicioIncluidoValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ServicioIncluidoValidatorTest extends TestCase
{
    private ServicioIncluidoValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new ServicioIncluidoValidator();
    }

    public function testAcceptsAValidIncludedService(): void
    {
        self::assertSame([], $this->validator->validate($this->validIncludedService()));
    }

    public function testBothIdsAreRequired(): void
    {
        $errors = $this->validator->validate([]);

        self::assertArrayHasKey('tipo_habitacion_id', $errors);
        self::assertArrayHasKey('servicio_habitacion_id', $errors);
    }

    #[DataProvider('invalidFieldProvider')]
    public function testRejectsInvalidFields(string $field, mixed $value): void
    {
        $includedService = $this->validIncludedService();
        $includedService[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($includedService));
    }

    public static function invalidFieldProvider(): array
    {
        return [
            'room type id zero' => ['tipo_habitacion_id', 0],
            'room type id with letters' => ['tipo_habitacion_id', 'doble'],
            'negative service id' => ['servicio_habitacion_id', -1],
            'decimal service id' => ['servicio_habitacion_id', 2.5],
            'empty service id' => ['servicio_habitacion_id', ''],
        ];
    }

    private function validIncludedService(): array
    {
        return [
            'tipo_habitacion_id' => 1,
            'servicio_habitacion_id' => 3,
        ];
    }
}
