<?php
declare(strict_types=1);

require_once __DIR__ . '/Contact.php';

$config = [
    'smtp_password' => '',
    'allowed_origins' => ['https://almasiskincare.co.za', 'https://www.almasiskincare.co.za'],
    'allow_localhost' => PHP_SAPI === 'cli-server',
];
if (is_file(__DIR__ . '/config.local.php')) {
    $local = require __DIR__ . '/config.local.php';
    if (!is_array($local)) {
        throw new RuntimeException('Invalid private configuration.');
    }
    $config = array_replace($config, $local);
}
$environmentPassword = getenv('ALMASI_SMTP_PASSWORD');
if (is_string($environmentPassword) && $environmentPassword !== '') {
    $config['smtp_password'] = $environmentPassword;
}
if (is_file(__DIR__ . '/vendor/autoload.php')) {
    require_once __DIR__ . '/vendor/autoload.php';
}

return $config;
