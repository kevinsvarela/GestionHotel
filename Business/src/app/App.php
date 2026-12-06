<?php

use Slim\Factory\AppFactory;
use DI\Container;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Server\RequestHandlerInterface as RequestHandler;
use JimTools\JwtAuth\Decoder\FirebaseDecoder;
use JimTools\JwtAuth\Exceptions\AuthorizationException;
use JimTools\JwtAuth\Middleware\JwtAuthentication;
use JimTools\JwtAuth\Options;
use JimTools\JwtAuth\Rules\RequestPathRule;
use JimTools\JwtAuth\Secret;

require __DIR__ . '/../../vendor/autoload.php';


$container = new Container();

$dotenv = Dotenv\Dotenv::createImmutable('/var/www/html');
$dotenv->load();

#Las reglas de negocio comparan fechas con "hoy" y "ahora"; el contenedor trabaja en UTC por defecto
date_default_timezone_set($_ENV['APP_TIMEZONE'] ?? 'America/Costa_Rica');

AppFactory::setContainer($container);

$app = AppFactory::create();
$app->addRoutingMiddleware();
$app->addBodyParsingMiddleware();

require_once "routes.php";
require_once "config.php";

#La bitácora se agrega antes que el JWT para que se ejecute después de él y ya tenga el token decodificado
$app->add(new \App\Services\BitacoraMiddleware($container->get(\App\Services\DataService::class)));

$app->add(new JwtAuthentication(
    new Options(isSecure: false),
    new FirebaseDecoder(new Secret($_ENV['KEY'], 'HS256')),
    [new RequestPathRule(['/'], ['/api/auth/login', '/api/auth/registro', '/api/publico'])],
));

$errorMiddleware = $app->addErrorMiddleware(filter_var($_ENV['APP_DEBUG'] ?? false, FILTER_VALIDATE_BOOLEAN),true,true);
$errorMiddleware->setErrorHandler(AuthorizationException::class,
    function ($request,AuthorizationException $exception, bool $displayErrorDetails) use($app) {
        $response = $app->getResponseFactory()->createResponse(401);
        $response->getBody()->write(json_encode([
            'error' => 'Token invalido o ausente.',
        ], JSON_UNESCAPED_UNICODE));
        return $response->withHeader('Content-Type', 'application/json; charset=utf-8');
    }
);
$app->add(function (Request $request, RequestHandler $handler) use ($app): Response {
	$origin = $request->getHeaderLine('Origin');
	#Orígenes permitidos separados por coma: navegador (ng serve) y la app de Android con Capacitor
	$allowedOrigins = array_map('trim', explode(',',
		$_ENV['CORS_ALLOWED_ORIGINS'] ?? $_ENV['CORS_ALLOWED_ORIGIN'] ?? 'http://localhost:4200,https://localhost,http://localhost,capacitor://localhost'));
	$permitido = in_array($origin, $allowedOrigins, true);

	if ($request->getMethod() === 'OPTIONS' && $permitido) {
		$response = $app->getResponseFactory()->createResponse(204);
	} else {
		$response = $handler->handle($request);
	}

	if (!$permitido) {
		return $response;
	}

	return $response
		->withHeader('Access-Control-Allow-Origin', $origin)
		->withHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
		->withHeader('Access-Control-Allow-Headers', 'Accept, Authorization, Content-Type, Origin, X-Requested-With')
		->withHeader('Vary', 'Origin');
}); 


$app->run();