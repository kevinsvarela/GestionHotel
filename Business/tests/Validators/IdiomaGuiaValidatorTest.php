<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\IdiomaGuiaValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class IdiomaGuiaValidatorTest extends TestCase
{
    private IdiomaGuiaValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new IdiomaGuiaValidator();
    }

    public function testAcceptsAValidGuideLanguage(): void
    {
        self::assertSame([], $this->validator->validate($this->validGuideLanguage()));
    }

    public function testAcceptsNumericStrings(): void
    {
        self::assertSame([], $this->validator->validate(['guia_id' => '2', 'idioma_id' => '5']));
    }

    public function testBothIdsAreRequired(): void
    {
        $errors = $this->validator->validate([]);

        self::assertArrayHasKey('guia_id', $errors);
        self::assertArrayHasKey('idioma_id', $errors);
    }

    #[DataProvider('invalidFieldProvider')]
    public function testRejectsInvalidFields(string $field, mixed $value): void
    {
        $guideLanguage = $this->validGuideLanguage();
        $guideLanguage[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($guideLanguage));
    }

    public static function invalidFieldProvider(): array
    {
        return [
            'guide id zero' => ['guia_id', 0],
            'negative guide id' => ['guia_id', -3],
            'guide id with letters' => ['guia_id', 'abc'],
            'language id zero' => ['idioma_id', 0],
            'decimal language id' => ['idioma_id', 1.5],
            'empty language id' => ['idioma_id', ''],
        ];
    }

    private function validGuideLanguage(): array
    {
        return [
            'guia_id' => 1,
            'idioma_id' => 2,
        ];
    }
}
