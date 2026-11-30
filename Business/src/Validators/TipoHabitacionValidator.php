<?php
declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;
use Respect\Validation\Exceptions\ValidationException;

final class TipoHabitacionValidator {
    private function reglas(): array {
        return [
            'nombre' => [
                'regla' => v::stringType()
                ->notBlank()
                ->length(v::between(3,60))
                ->regex('/^[A-Za-zÑñÁÉÍÓÚáéíóúÜü ]{3,60}$/u'),
                'mensaje' => 'El nombre es obligatorio y debe tener entre 3 y 60 caracteres, solo letras y espacios.',
            ],
            'descripcion' => [
                'regla' => v::stringType()
                ->length(v::between(1,1000)),
                'mensaje' => 'La descripción debe ser texto de máximo 1000 caracteres.',
            ],
            'capacidad' => [
                'regla' => v::intVal()
                ->greaterThanOrEqual(1)
                ->lessThanOrEqual(255),
                'mensaje' => 'La capacidad es obligatoria y debe ser un número entero entre 1 y 255.',
            ],
            'precio_noche' => [
                'regla' => v::numericVal()
                ->greaterThan(0)
                ->lessThanOrEqual(99999999.99),
                'mensaje' => 'El precio por noche es obligatorio, debe ser numérico y mayor a 0.',
            ],
            'foto_url' => [
                'regla' => v::stringType()
                ->notBlank()
                ->length(v::between(10,255))
                ->regex('/^(https?:\/\/\S+|resources\/(fotos\/)?[\w.-]+\.(jpe?g|png|webp))$/i'),
                'mensaje' => 'La foto debe ser una URL con http:// o https:// o una imagen de la carpeta resources, de máximo 255 caracteres.',
            ],
            'activo' => [
                'regla' => v::intVal()
                ->greaterThanOrEqual(0)
                ->lessThanOrEqual(1),
                'mensaje' => 'El campo activo debe ser 0 o 1.',
            ],
        ];
    }

    public function validate(array $data, bool $parcial = false): array {
        $errores = [];

        foreach ($this->reglas() as $campo => $config){
            #En una actualización solo se validan los campos que se envían
            if($parcial && !array_key_exists($campo, $data)){
                continue;
            }
            $valor = $data[$campo] ?? null;
            $regla = $config['regla'];
            $mensaje = $config['mensaje'];
            if(($campo === 'descripcion' || $campo === 'foto_url' || $campo === 'activo') && ($valor === null || $valor === '')){
                continue;
            }
            if($regla->validate($valor)->hasFailed()){
                $errores[$campo] = $mensaje;
            }
        }
        return $errores;
    }
}
