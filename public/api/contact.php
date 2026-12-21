<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

try {
    // Both locally and on cPanel, the private folder is a sibling of the web root.
    $private = dirname(__DIR__, 2) . '/almasi-contact';
    $config = require $private . '/bootstrap.php';
    $stream = fopen('php://input', 'rb');
    $raw = stream_get_contents($stream, \Almasi\Contact\MAX_BODY_BYTES + 1);
    fclose($stream);
    $result = \Almasi\Contact\handleRequest(
        $_SERVER,
        $raw,
        $config,
        static fn (array $settings, array $enquiry): bool => \Almasi\Contact\createEnquiryMailer($settings, $enquiry)->send(),
        static fn (string $ip): bool => \Almasi\Contact\consumeRateLimit($private . '/storage', $ip),
    );
} catch (Throwable) {
    error_log('Almasi contact: private server configuration unavailable.');
    $result = ['status' => 503, 'body' => ['ok' => false, 'error' => 'mail_unavailable']];
}
if ($result['status'] === 405) {
    header('Allow: POST');
}
if ($result['status'] === 429) {
    header('Retry-After: 900');
}
http_response_code($result['status']);
echo json_encode($result['body']);
