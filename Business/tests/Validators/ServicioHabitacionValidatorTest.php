<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\ServicioHabitacionValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ServicioHabitacionValidatorTest extends TestCase
{
    private ServicioHabitacionValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new ServicioHabitacionValidator();
    }

    #[DataProvider('validNameProvider')]
    public function testAcceptsValidServices(string $value): void
    {
        self::assertSame([], $this->validator->validate(['nombre' => $value]));
    }

    public static function validNameProvider(): array
    {
        return [
            'name with hyphen' => ['Wi-Fi'],
            'name with spaces and accents' => ['Aire acondicionado y café'],
            'name with digits' => ['TV 42 pulgadas'],
            'two characters' => ['TV'],
        ];
    }

    public function testPartialUpdateOnlyValidatesSentFields(): void
    {
        self::assertSame([], $this->validator->validate([], true));
        self::assertArrayHasKey('nombre', $this->validator->validate(['nombre' => 'A'], true));
    }

    #[DataProvider('invalidNameProvider')]
    public function testRejectsInvalidNames(mixed $value): void
    {
        self::assertArrayHasKey('nombre', $this->validator->validate(['nombre' => $value]));
    }

    public static function invalidNameProvider(): array
    {
        return [
            'empty name' => [''],
            'too short' => ['A'],
            'too long' => [str_repeat('a', 61)],
            'name with underscore' => ['Wi_Fi'],
            'name with symbols' => ['Minibar!'],
            'missing name' => [null],
        ];
    }
}
