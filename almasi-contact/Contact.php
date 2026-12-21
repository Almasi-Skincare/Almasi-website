<?php
declare(strict_types=1);

namespace Almasi\Contact;

use InvalidArgumentException;
use PHPMailer\PHPMailer\PHPMailer;
use RuntimeException;
use Throwable;

const MAILBOX = 'hello@almasiskincare.co.za';
const MAX_BODY_BYTES = 12288;
const RATE_WINDOW = 900;
const RATE_LIMIT = 8;
const TOPICS = [
    'general' => 'General enquiry',
    'digital-skin' => 'Digital Skin',
    'product-enquiry' => 'Product enquiry',
    'products' => 'Product partnerships',
    'business' => 'Business or investment',
];

function validateEnquiry(array $data): array
{
    $clean = [];
    foreach (['name' => 100, 'email' => 254, 'topic' => 40, 'message' => 1500] as $field => $limit) {
        if (!isset($data[$field]) || !is_string($data[$field])) {
            throw new InvalidArgumentException('Invalid field.');
        }
        $value = trim($data[$field]);
        $length = preg_match_all('/./us', $value);
        if ($length === false || $length === 0 || $length > $limit) {
            throw new InvalidArgumentException('Invalid length.');
        }
        $clean[$field] = $value;
    }

    if (preg_match('/[\x00-\x1F\x7F]/', $clean['name'] . $clean['email'])
        || strlen($clean['email']) > 254
        || !filter_var($clean['email'], FILTER_VALIDATE_EMAIL)
        || !array_key_exists($clean['topic'], TOPICS)
        || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $clean['message'])) {
        throw new InvalidArgumentException('Invalid enquiry.');
    }
    return $clean;
}

// Shared file locking keeps the limit consistent across cPanel PHP workers.
// Store only hashed IP addresses and short-lived counters, never message content.
function consumeRateLimit(string $directory, string $ip, ?int $now = null): bool
{
    $now ??= time();
    if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Rate storage unavailable.');
    }
    $path = $directory . '/rate-limit.json';
    $file = @fopen($path, 'c+');
    if ($file === false) {
        throw new RuntimeException('Rate storage unavailable.');
    }
    try {
        if (!flock($file, LOCK_EX)) {
            throw new RuntimeException('Rate storage lock unavailable.');
        }
        @chmod($path, 0600);
        $raw = stream_get_contents($file);
        $entries = $raw === '' ? [] : json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        if (!is_array($entries)) {
            throw new RuntimeException('Rate storage invalid.');
        }
        foreach ($entries as $key => $entry) {
            if ($entry['expires'] <= $now) {
                unset($entries[$key]);
            }
        }
        $key = hash('sha256', $ip);
        $entry = $entries[$key] ?? ['count' => 0, 'expires' => $now + RATE_WINDOW];
        $allowed = $entry['count'] < RATE_LIMIT && (isset($entries[$key]) || count($entries) < 4096);
        if ($allowed) {
            $entry['count']++;
            $entries[$key] = $entry;
        }
        $encoded = json_encode($entries, JSON_THROW_ON_ERROR);
        rewind($file);
        if (!ftruncate($file, 0) || fwrite($file, $encoded) !== strlen($encoded) || !fflush($file)) {
            throw new RuntimeException('Rate storage write failed.');
        }
        return $allowed;
    } finally {
        flock($file, LOCK_UN);
        fclose($file);
    }
}

function createEnquiryMailer(array $config, array $enquiry): PHPMailer
{
    $mail = new PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = 'mail.almasiskincare.co.za';
    $mail->Port = 465;
    $mail->SMTPAuth = true;
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    $mail->Username = MAILBOX;
    $mail->Password = $config['smtp_password'];
    $mail->Timeout = 10;
    $mail->getSMTPInstance()->Timelimit = 15;
    $mail->SMTPDebug = 0;
    $mail->CharSet = PHPMailer::CHARSET_UTF8;
    $mail->Encoding = PHPMailer::ENCODING_QUOTED_PRINTABLE;
    $mail->XMailer = 'Almasi website';
    $mail->setFrom(MAILBOX, 'Almasi Website');
    $mail->addAddress(MAILBOX, 'Almasi Skin');
    $mail->addReplyTo($enquiry['email'], $enquiry['name']);
    $mail->Subject = 'Website enquiry — ' . TOPICS[$enquiry['topic']];
    $mail->Body = implode("\n", [
        'A new enquiry from the Almasi website',
        '',
        'Name: ' . $enquiry['name'],
        'Email: ' . $enquiry['email'],
        'Topic: ' . TOPICS[$enquiry['topic']],
        '',
        $enquiry['message'],
        '',
        'Reply to this email to contact the visitor.',
    ]);
    return $mail;
}

function response(int $status, ?string $error = null): array
{
    return ['status' => $status, 'body' => $error === null ? ['ok' => true] : ['ok' => false, 'error' => $error]];
}

function handleRequest(array $server, string $raw, array $config, callable $send, callable $limit): array
{
    if (($server['REQUEST_METHOD'] ?? '') !== 'POST') {
        return response(405, 'method_not_allowed');
    }
    $origin = $server['HTTP_ORIGIN'] ?? '';
    $localOrigin = ($config['allow_localhost'] ?? false)
        && preg_match('#^http://(?:localhost|127\.0\.0\.1):[0-9]{1,5}$#D', $origin);
    if ((!in_array($origin, $config['allowed_origins'], true) && !$localOrigin)
        || ($server['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
        return response(403, 'origin_not_allowed');
    }
    if (strtolower(trim(explode(';', $server['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
        return response(415, 'json_required');
    }
    if (strlen($raw) > MAX_BODY_BYTES || (int) ($server['CONTENT_LENGTH'] ?? 0) > MAX_BODY_BYTES) {
        return response(413, 'message_too_large');
    }
    try {
        $data = json_decode($raw, false, 32, JSON_THROW_ON_ERROR);
    } catch (Throwable) {
        return response(400, 'invalid_json');
    }
    if (!is_object($data)) {
        return response(422, 'invalid_fields');
    }
    $data = get_object_vars($data);
    if (isset($data['website']) && !is_string($data['website'])) {
        return response(422, 'invalid_fields');
    }
    try {
        $enquiry = validateEnquiry($data);
    } catch (InvalidArgumentException) {
        return response(422, 'invalid_fields');
    }
    if (trim($data['website'] ?? '') !== '') {
        return response(202); // Silently discard honeypot submissions without sending mail.
    }
    if (!is_string($config['smtp_password'] ?? null) || $config['smtp_password'] === '') {
        return response(503, 'mail_unavailable');
    }
    try {
        if (!$limit($server['REMOTE_ADDR'] ?? 'unknown')) {
            return response(429, 'rate_limited');
        }
        if ($send($config, $enquiry) !== true) {
            throw new RuntimeException('SMTP did not accept the message.');
        }
    } catch (Throwable) {
        // Do not expose SMTP credentials, error transcripts or visitor data in responses/logs.
        error_log('Almasi contact: delivery or rate-storage failure.');
        return response(502, 'delivery_failed');
    }
    return response(200);
}
