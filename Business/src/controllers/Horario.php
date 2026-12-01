<?php

namespace App\controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

class Horario {

    public const CHECKIN = '14:00';
    public const CHECKOUT = '12:00';

    public function __construct(private ContainerInterface $container){}

    public function actual(Request $request, Response $response, array $args): Response {
        $response->getBody()->write(json_encode(['data' => [
            'checkin' => self::CHECKIN,
            'checkout' => self::CHECKOUT,
        ]], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        return $response
            ->withHeader('Content-Type','application/json; charset=utf-8')
            ->withStatus(200);
    }
}
