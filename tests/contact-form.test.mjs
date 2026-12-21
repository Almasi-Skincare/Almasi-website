import test from 'node:test';
import assert from 'node:assert/strict';
import { connectContactForm } from '../src/contact-form.js';

function setup(t) {
  const fields = Object.fromEntries(Object.entries({ name: 'Zoë', email: 'visitor@example.com', topic: 'general', message: 'Hello Almasi', website: '' }).map(([name, value]) => [name, {
    value, validityMessage: '', setCustomValidity(message) { this.validityMessage = message; }, addEventListener() {},
  }]));
  const label = { textContent: 'Send message' };
  const button = { disabled: false, querySelector: () => label };
  const status = { textContent: '', dataset: {} };
  const attributes = new Map();
  let submit;
  let resets = 0;
  const form = {
    action: 'https://almasiskincare.co.za/api/contact.php',
    elements: { namedItem: (name) => fields[name] },
    querySelector: (selector) => selector === 'button[type="submit"]' ? button : status,
    addEventListener: (event, listener) => { if (event === 'submit') submit = listener; },
    reportValidity: () => Object.values(fields).every((field) => !field.validityMessage),
    setAttribute: (key, value) => attributes.set(key, value),
    removeAttribute: (key) => attributes.delete(key),
    reset: () => { resets++; Object.values(fields).forEach((field) => { field.value = ''; }); },
  };
  t.mock.method(globalThis, 'FormData', function () {
    return Object.entries(fields).map(([name, field]) => [name, field.value]);
  });
  connectContactForm(form);
  return { fields, button, label, status, attributes, submit: () => submit({ preventDefault() {} }), resets: () => resets };
}

test('Sending prevents duplicates and clears the form only after SMTP success', async (t) => {
  const ui = setup(t);
  let complete;
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://almasiskincare.co.za/api/contact.php');
    assert.equal(options.method, 'POST');
    assert.equal(JSON.parse(options.body).email, 'visitor@example.com');
    return new Promise((resolve) => { complete = resolve; });
  });
  const pending = ui.submit();
  assert.equal(ui.button.disabled, true);
  assert.equal(ui.attributes.get('aria-busy'), 'true');
  assert.equal(ui.resets(), 0);
  await ui.submit();
  assert.equal(fetchMock.mock.callCount(), 1);
  complete(Response.json({ ok: true }));
  await pending;
  assert.equal(ui.resets(), 1);
  assert.equal(ui.status.dataset.state, 'success');
  assert.equal(ui.button.disabled, false);
  assert.equal(ui.label.textContent, 'Send message');
  assert.equal(ui.attributes.has('aria-busy'), false);
});

for (const [name, result] of [
  ['SMTP failure', () => Response.json({ ok: false }, { status: 502 })],
  ['missing server configuration', () => Response.json({ ok: false }, { status: 503 })],
  ['rate limiting', () => Response.json({ ok: false }, { status: 429 })],
  ['an HTML fallback from a static host', () => new Response('<html>Not an API</html>')],
  ['network failure', () => { throw new TypeError('Network unavailable'); }],
]) {
  test(`${name} preserves the enquiry and allows retrying`, async (t) => {
    const ui = setup(t);
    t.mock.method(globalThis, 'fetch', async () => result());
    await ui.submit();
    assert.equal(ui.status.dataset.state, 'error');
    assert.match(ui.status.textContent, /hello@almasiskincare.co.za/);
    assert.equal(ui.fields.message.value, 'Hello Almasi');
    assert.equal(ui.resets(), 0);
    assert.equal(ui.button.disabled, false);
    assert.equal(ui.attributes.has('aria-busy'), false);
  });
}

test('Whitespace-only messages cannot be submitted', async (t) => {
  const ui = setup(t);
  ui.fields.message.value = '    ';
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  await ui.submit();
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.equal(ui.button.disabled, false);
  assert.ok(ui.fields.message.validityMessage);
});
