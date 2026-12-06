<?php
$container->set('config', function(){
    return (object) [
        'api_data' => rtrim($_ENV['API_DATA'],'/'),
        'key' => $_ENV['KEY'],
        'timeout' =>(float) ($_ENV['API_TIMEOUT'] ?? 5),
        'jwt_ttl' => (int) ($_ENV['JWT_TTL'] ?? 3600),
        'key_ref' => $_ENV['KEY_REF'] ?? hash('sha256', $_ENV['KEY'] . '|refresh'),
        'jwt_ref_ttl' => (int) ($_ENV['JWT_REF_TTL'] ?? 604800),
        'fotos' => rtrim($_ENV['FOTOS_DIR'] ?? '/var/www/html/fotos', '/'),
        'fotos_tours' => rtrim($_ENV['FOTOS_TOURS_DIR'] ?? '/var/www/html/fotos_tours', '/'),
        'fotos_habitaciones' => rtrim($_ENV['FOTOS_HABITACIONES_DIR'] ?? '/var/www/html/fotos_habitaciones', '/'),
        'fotos_perfiles' => rtrim($_ENV['FOTOS_PERFILES_DIR'] ?? '/var/www/html/fotos_perfiles', '/')
    ];
});

$container->set(\App\Services\DataService::class, function($container){
    return new \App\Services\DataService($container->get('config'));
});