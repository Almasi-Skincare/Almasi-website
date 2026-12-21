const fallbackMessage = 'We couldn’t send your message. Please try again or email hello@almasiskincare.co.za.';

export function connectContactForm(form) {
  const button = form.querySelector('button[type="submit"]');
  const label = button.querySelector('[data-submit-label]');
  const status = form.querySelector('[data-form-status]');
  let sending = false;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;

    const values = Object.fromEntries(new FormData(form));
    for (const key of ['name', 'email', 'message']) {
      const field = form.elements.namedItem(key);
      values[key] = field.value.trim();
      field.setCustomValidity(values[key] ? '' : 'Please fill out this field.');
      field.addEventListener('input', () => field.setCustomValidity(''), { once: true });
    }
    if (!form.reportValidity()) return;

    sending = true;
    button.disabled = true;
    label.textContent = 'Sending…';
    form.setAttribute('aria-busy', 'true');
    status.dataset.state = 'pending';
    status.textContent = 'Sending your message…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35000);

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(values),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.ok !== true) {
        throw new Error(response.status === 429
          ? 'Please wait a few minutes before sending another message, or email hello@almasiskincare.co.za.'
          : fallbackMessage);
      }

      form.reset();
      status.dataset.state = 'success';
      status.textContent = 'Your message has been sent. Thank you for getting in touch with Almasi.';
    } catch (error) {
      status.dataset.state = 'error';
      status.textContent = error.message === fallbackMessage || error.message.startsWith('Please wait')
        ? error.message : fallbackMessage;
    } finally {
      clearTimeout(timeout);
      sending = false;
      button.disabled = false;
      label.textContent = 'Send message';
      form.removeAttribute('aria-busy');
    }
  });
}
