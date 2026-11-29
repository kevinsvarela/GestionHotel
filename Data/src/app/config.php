<?php
use Psr\Container\ContainerInterface;

$container->set('config_bd', function(){
    return(object)[
        'host' => $_ENV['DB_HOST'],
        'port' => (int) ($_ENV['DB_PORT'] ?? 3306),
        'username' => $_ENV['DB_USER'],
        'password' => $_ENV['DB_PASSW'],
        'database' => $_ENV['DB_NAME'],
        'charset' => 'utf8mb4',
        'ssl' => filter_var($_ENV['DB_SSL'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'ssl_ca' => $_ENV['DB_SSL_CA'] ?? '',
        'ssl_verify' => isset($_ENV['DB_SSL_VERIFY'])
            ? filter_var($_ENV['DB_SSL_VERIFY'], FILTER_VALIDATE_BOOLEAN)
            : null
    ];
});

$container->set('pdo_ssl_options', function(ContainerInterface $c){
    $conf = $c->get('config_bd');
    if (!$conf->ssl) {
        return [];
    }

    $attrCa = defined('Pdo\Mysql::ATTR_SSL_CA')
        ? \Pdo\Mysql::ATTR_SSL_CA : PDO::MYSQL_ATTR_SSL_CA;
    $attrVerify = defined('Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT')
        ? \Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT : PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT;

    $customCa = $conf->ssl_ca !== '';
    $ca = $customCa ? $conf->ssl_ca : '/etc/ssl/certs/ca-certificates.crt';
    $verify = $conf->ssl_verify ?? $customCa;

    return [
        $attrCa => $ca,
        $attrVerify => $verify
    ];
});