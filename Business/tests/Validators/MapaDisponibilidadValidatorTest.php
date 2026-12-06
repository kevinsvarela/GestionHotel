<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\MapaDisponibilidadValidator;
use PHPUnit\Framework\TestCase;

final class MapaDisponibilidadValidatorTest extends TestCase
{
    private MapaDisponibilidadValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new MapaDisponibilidadValidator();
    }

    public function testAcceptsAValidRange(): void
    {
        self::assertSame([], $this->validator->validate('2026-12-01', '2026-12-14'));
    }

    public function testAcceptsASingleDay(): void
    {
        self::assertSame([], $this->validator->validate('2026-12-01', '2026-12-01'));
    }

    public function testAcceptsTheMaximumRange(): void
    {
        self::assertSame([], $this->validator->validate('2026-12-01', '2026-12-31'));
    }

    public function testRejectsARangeLongerThanTheMaximum(): void
    {
        self::assertArrayHasKey('hasta', $this->validator->validate('2026-12-01', '2027-01-01'));
    }

    public function testRejectsAnEndBeforeTheStart(): void
    {
        self::assertArrayHasKey('hasta', $this->validator->validate('2026-12-10', '2026-12-01'));
    }

    public function testRejectsMissingOrMalformedDates(): void
    {
        $errores = $this->validator->validate('', '2026-02-30');

        self::assertArrayHasKey('desde', $errores);
        self::assertArrayHasKey('hasta', $errores);
    }
}
