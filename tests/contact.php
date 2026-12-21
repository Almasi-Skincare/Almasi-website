<?php
declare(strict_types=1);

use function Almasi\Contact\consumeRateLimit;
use function Almasi\Contact\createEnquiryMailer;
use function Almasi\Contact\handleRequest;
use const Almasi\Contact\MAILBOX;
use const Almasi\Contact\RATE_LIMIT;
use const Almasi\Contact\RATE_WINDOW;

require __DIR__ . '/../almasi-contact/Contact.php';
require __DIR__ . '/../almasi-contact/vendor/autoload.php';

$checks = 0;
function check(bool $condition, string $description): void
{
    global $checks;
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $description);
    }
    $checks++;
}

$storage = sys_get_temp_dir() . '/almasi-contact-test-' . bin2hex(random_bytes(6));
mkdir($storage, 0700);
ini_set('error_log', $storage . '/errors.log');
try {
    $config = ['smtp_password' => 'test-only-not-a-real-password', 'allowed_origins' => ['https://almasiskincare.co.za']];
    $server = [
        'REQUEST_METHOD' => 'POST',
        'HTTP_ORIGIN' => 'https://almasiskincare.co.za',
        'CONTENT_TYPE' => 'application/json; charset=utf-8',
        'REMOTE_ADDR' => '192.0.2.1',
    ];
    $data = ['name' => '  Zoë Test  ', 'email' => 'visitor@example.com', 'topic' => 'digital-skin', 'message' => "  Hello Almasi,\nI’d like to hear more.  ", 'website' => ''];
    $sent = [];
    $send = static function (array $settings, array $enquiry) use (&$sent): bool {
        $sent[] = $enquiry;
        return true;
    };
    $limit = static fn (string $ip): bool => true;
    $request = static fn (array $fields, array $headers = [], array $settings = []): array => handleRequest(
        array_replace($server, $headers), json_encode($fields, JSON_THROW_ON_ERROR), array_replace($config, $settings), $send, $limit,
    );

    check($request($data)['status'] === 200 && count($sent) === 1, 'A valid enquiry sends exactly one message.');
    check($sent[0]['name'] === 'Zoë Test' && str_starts_with($sent[0]['message'], 'Hello'), 'Input is trimmed and Unicode is preserved.');
    foreach ([
        ['name' => '   '], ['email' => 'invalid'], ['email' => "visitor@example.com\r\nBcc: other@example.com"],
        ['name' => "Visitor\r\nBcc: other@example.com"], ['topic' => 'not-a-topic'], ['email' => ['visitor@example.com']],
        ['message' => str_repeat('x', 1501)], ['message' => "Hello\x00there"], ['name' => str_repeat('é', 101)],
    ] as $invalid) {
        check($request(array_replace($data, $invalid))['status'] === 422, 'Invalid field is rejected.');
    }
    check(count($sent) === 1, 'Invalid requests never invoke SMTP.');
    check($request($data, ['REQUEST_METHOD' => 'GET'])['status'] === 405, 'Only POST is accepted.');
    check($request($data, ['HTTP_ORIGIN' => 'https://other.example'])['status'] === 403, 'Other origins are rejected.');
    check($request($data, ['HTTP_ORIGIN' => ''])['status'] === 403, 'Requests with no origin are rejected.');
    check($request($data, ['HTTP_SEC_FETCH_SITE' => 'cross-site'])['status'] === 403, 'Cross-site browser requests are rejected.');
    check($request($data, ['CONTENT_TYPE' => 'text/plain'])['status'] === 415, 'Non-JSON requests are rejected.');
    check(handleRequest($server, '{broken', $config, $send, $limit)['status'] === 400, 'Broken JSON is rejected.');
    check(handleRequest($server, str_repeat('x', 12289), $config, $send, $limit)['status'] === 413, 'Large bodies are rejected.');
    check(handleRequest($server, '[]', $config, $send, $limit)['status'] === 422, 'JSON arrays are rejected.');
    check($request(array_replace($data, ['website' => 'spam.example']))['status'] === 202 && count($sent) === 1, 'Honeypot submissions do not send mail.');
    check($request($data, [], ['smtp_password' => ''])['status'] === 503 && count($sent) === 1, 'Missing credentials never report delivery.');
    $limited = handleRequest($server, json_encode($data), $config, $send, static fn (): bool => false);
    check($limited['status'] === 429 && count($sent) === 1, 'Rate limits stop delivery.');
    $failure = handleRequest($server, json_encode($data), $config, static function (): bool {
        throw new RuntimeException('secret SMTP transcript and test-only-not-a-real-password');
    }, $limit);
    check($failure['status'] === 502 && $failure['body']['ok'] === false, 'SMTP exceptions never return success.');
    check(!str_contains(json_encode($failure), 'password'), 'SMTP internals stay out of responses.');
    check(!str_contains(file_get_contents($storage . '/errors.log'), 'password'), 'SMTP internals stay out of logs.');
    check(handleRequest($server, json_encode($data), $config, static fn (): bool => false, $limit)['status'] === 502, 'A false send result is treated as failure.');

    $mailer = createEnquiryMailer($config, $sent[0]);
    check($mailer->Host === 'mail.almasiskincare.co.za' && $mailer->Port === 465 && $mailer->SMTPSecure === 'ssl' && $mailer->SMTPAuth, 'Authenticated SMTPS uses the supplied host and port.');
    check($mailer->Username === MAILBOX && $mailer->From === MAILBOX, 'Sender stays fixed to the authenticated Almasi mailbox.');
    check($mailer->getToAddresses() === [[MAILBOX, 'Almasi Skin']], 'Recipient cannot be changed by a visitor.');
    check(array_values($mailer->getReplyToAddresses()) === [['visitor@example.com', 'Zoë Test']], 'Replies go to the visitor.');
    check($mailer->preSend() && str_contains($mailer->getSentMIMEMessage(), 'Reply-To:'), 'PHPMailer composes a valid message without connecting to SMTP.');

    for ($i = 0; $i < RATE_LIMIT; $i++) {
        check(consumeRateLimit($storage, '192.0.2.1', 1000), 'Requests within the limit are accepted.');
    }
    check(!consumeRateLimit($storage, '192.0.2.1', 1000), 'The next request is blocked across persisted calls.');
    check(consumeRateLimit($storage, '192.0.2.2', 1000), 'Other visitors have a separate limit.');
    check(!str_contains(file_get_contents($storage . '/rate-limit.json'), '192.0.2.'), 'Rate storage does not contain raw IP addresses.');
    check(consumeRateLimit($storage, '192.0.2.1', 1000 + RATE_WINDOW), 'Expired rate counters reset.');
    echo "Contact checks passed: $checks. No live email was sent.\n";
} finally {
    foreach (['rate-limit.json', 'errors.log'] as $file) {
        if (is_file($storage . '/' . $file)) {
            unlink($storage . '/' . $file);
        }
    }
    rmdir($storage);
}
