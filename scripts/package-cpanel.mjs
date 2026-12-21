import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!existsSync(path.join(root, 'dist/contact.html')) || !existsSync(path.join(root, 'almasi-contact/vendor/autoload.php'))) {
  throw new Error('Run composer install --working-dir=almasi-contact --no-dev, then npm run build first.');
}
// A new directory on every run avoids copying over, or retaining, private settings.
const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
const bundle = path.join(root, '.cpanel-build', stamp);
mkdirSync(bundle, { recursive: true });
cpSync(path.join(root, 'README.md'), path.join(bundle, 'README.md'));
cpSync(path.join(root, 'dist'), path.join(bundle, 'public_html'), { recursive: true });
const privateDirectory = path.join(bundle, 'almasi-contact');
mkdirSync(privateDirectory);
for (const entry of ['Contact.php', 'bootstrap.php', 'config.example.php', 'composer.json', 'composer.lock', '.htaccess', 'vendor']) {
  cpSync(path.join(root, 'almasi-contact', entry), path.join(privateDirectory, entry), { recursive: true });
}
console.log(`cPanel upload bundle: ${bundle}`);
console.log('Upload public_html contents to the site document root; put almasi-contact beside that root.');
console.log('Set the mailbox password privately in almasi-contact/config.local.php on the server.');
