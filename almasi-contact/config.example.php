<?php
declare(strict_types=1);

// On cPanel, copy to config.local.php in this private directory, outside public_html.
// Set the mailbox password there, or use the ALMASI_SMTP_PASSWORD server variable.
// config.local.php is excluded from Git and deployment packages.
return [
    'smtp_password' => '',
    'allowed_origins' => [
        'https://almasiskincare.co.za',
        'https://www.almasiskincare.co.za',
    ],
];
