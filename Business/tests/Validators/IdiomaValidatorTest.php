<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\IdiomaValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class IdiomaValidatorTest extends TestCase
{
    private IdiomaValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new IdiomaValidator();
    }

    public function testAcceptsAValidLanguage(): void
    {
        self::assertSame([], $this->validator->validate(['nombre' => 'Inglés']));
    }

    public function testAcceptsNamesWithSpaces(): void
    {
        self::assertSame([], $this->validator->validate(['nombre' => 'Lengua de señas']));
    }

    public function testPartialUpdateOnlyValidatesSentFields(): void
    {
        self::assertSame([], $this->validator->validate([], true));
        self::assertArrayHasKey('nombre', $this->validator->validate(['nombre' => 'Fr'], true));
    }

    public function testNameIsRequired(): void
    {
        self::assertArrayHasKey('nombre', $this->validator->validate([]));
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
            'too short' => ['En'],
            'too long' => [str_repeat('a', 41)],
            'name with digits' => ['Inglés 2'],
            'name with symbols' => ['Inglés!'],
            'not a string' => [123],
        ];
    }
}
