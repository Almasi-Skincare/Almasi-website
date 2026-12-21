# Almasi Skin website

Vite and vanilla JavaScript, with a PHP contact endpoint for Domains.co.za / cPanel.

## Develop

Install Node dependencies with `npm ci`, then run `npm run dev`.

To use the contact form locally, install PHP 8.2+ with OpenSSL and Composer, then run:

```sh
composer install --working-dir=almasi-contact --no-dev --prefer-dist
npm run dev:mail
```

Keep that PHP process running alongside Vite. Vite forwards `/api/` to PHP on port 8787. The form returns an error until SMTP credentials are configured; it never simulates delivery. Localhost origins are accepted only by PHP's development server.

## Configure email on cPanel

The endpoint sends enquiries **to hello@almasiskincare.co.za**, through `mail.almasiskincare.co.za:465` using authenticated SMTPS. The sender is the Almasi mailbox and Reply-To is the visitor's validated address. No IMAP or POP3 settings are needed for sending.

1. In cPanel, select a supported PHP version (8.2 or newer) and enable OpenSSL. Keep HTTPS enabled for the website.
2. Put the private `almasi-contact` directory in your account home, **outside `public_html`**. It must include the Composer `vendor` directory. The deployment package described below includes it.
3. Inside that private directory, copy `config.example.php` to `config.local.php`. Enter the real mailbox password as `smtp_password` using cPanel's file editor. Set the file permissions to **600**. Alternatively configure the server environment variable `ALMASI_SMTP_PASSWORD`, which takes precedence over the file.
4. Keep the exact public website origins in `allowed_origins`. The defaults cover the HTTPS apex and www domains. Add a staging origin explicitly when needed.
5. Upload the built site's files to `public_html`, including `api/contact.php`. The private folder should be its sibling:

```text
/home/CPANEL_USERNAME/
  almasi-contact/
    bootstrap.php
    Contact.php
    config.local.php       # private password; never in Git or an upload bundle
    vendor/
    storage/               # automatically created; must be writable by PHP
  public_html/
    index.html
    contact.html
    api/contact.php
    assets/
    ...
```

The endpoint locates the private folder relative to the document root. If the domain uses a different document root, set `$private` in `api/contact.php` to the absolute path of the private folder in your account home. Keep it outside all public document roots.

Never upload the complete repository into `public_html`, put the password in frontend JavaScript, or commit `config.local.php`. Git ignores credentials, vendor files, rate storage and upload bundles. Deployment packaging uses an explicit list of private code/dependencies and **excludes local configuration and storage**.

## Build an upload package

```sh
composer install --working-dir=almasi-contact --no-dev --prefer-dist
npm ci
npm run build
npm run package:cpanel
```

The last command creates a fresh directory in `.cpanel-build/` with `public_html/` and `almasi-contact/`. Upload those directories to the corresponding locations above. Preserve any existing private `config.local.php` during updates. `vite preview` alone cannot execute PHP or send mail.

## Verify

```sh
npm run test:contact
npm run test:contact-form
npm run build
```

The contact checks cover input validation, email header injection, fixed sender/recipient, visitor Reply-To, origin checks, honeypot filtering, persisted rate limits, missing credentials, and SMTP failure/success responses. They use mocked delivery and do not send an email.

After deployment and password configuration, submit one real enquiry from the HTTPS contact page. Confirm the message arrives in the Almasi inbox and that Reply addresses the visitor. SMTP acceptance triggers the success state; only this inbox check verifies final delivery. No live delivery has been verified as part of local development.

The endpoint limits each visitor IP to eight attempts per 15 minutes, stores only short-lived hashed IP counters, and does not save enquiries to disk. It uses `REMOTE_ADDR`; if a CDN or proxy is added, configure trusted visitor addressing with the host before changing that behavior. Delivery failures keep the visitor's message in the form and display a direct email alternative.
