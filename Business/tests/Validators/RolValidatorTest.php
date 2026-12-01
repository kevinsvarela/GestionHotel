<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\RolValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class RolValidatorTest extends TestCase
{
    private RolValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new RolValidator();
    }

    public function testAcceptsAValidRole(): void
    {
        self::assertSame([], $this->validator->validate(['nombre' => 'RECEPCIONISTA']));
    }

    public function testAcceptsUnderscores(): void
    {
        self::assertSame([], $this->validator->validate(['nombre' => 'GUIA_TURISTICO']));
    }

    public function testPartialUpdateOnlyValidatesSentFields(): void
    {
        self::assertSame([], $this->validator->validate([], true));
        self::assertArrayHasKey('nombre', $this->validator->validate(['nombre' => 'admin'], true));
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
            'lowercase name' => ['admin'],
            'too short' => ['AD'],
            'too long' => [str_repeat('A', 31)],
            'name with spaces' => ['ADMIN GENERAL'],
            'name with digits' => ['ADMIN2'],
            'missing name' => [null],
        ];
    }
}
