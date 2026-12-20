const mobileNav = document.querySelector('.mobile-nav');

mobileNav?.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && mobileNav.open) {
    mobileNav.open = false;
    mobileNav.querySelector('summary').focus();
  }
});

const desktopLayout = window.matchMedia('(min-width: 701px)');
desktopLayout.addEventListener('change', (event) => {
  if (event.matches && mobileNav) mobileNav.open = false;
});

const previewSteps = document.querySelectorAll('[data-preview-step]');
const previewPanels = new Map(
  Array.from(previewSteps, (step) => [step, document.getElementById(step.getAttribute('aria-controls'))])
);

previewSteps.forEach((step) => {
  step.addEventListener('click', () => {
    previewPanels.forEach((panel, button) => {
      const isSelected = button === step;
      button.setAttribute('aria-pressed', String(isSelected));
      panel.hidden = !isSelected;
    });
  });
});

const contactForm = document.querySelector('[data-contact-form]');

const productNames = new Map([
  ['niacinamide', 'Niacinamide Serum'],
  ['skin-harmony', 'Skin Harmony Moisturiser'],
  ['hydrarestore', 'HydraRestore Moisturiser'],
  ['coconut-vanilla', 'Coconut Milk & Vanilla Body Lotion'],
  ['lavender-musk', 'Lavender Musk Body Lotion'],
  ['rooibos-soap', 'Rooibos Glycerin Soap'],
]);

const productCollection = document.querySelector('[data-product-collection]');

if (productCollection) {
  const filters = document.querySelector('[data-product-filters]');
  const buttons = filters.querySelectorAll('[data-product-filter]');
  const cards = productCollection.querySelectorAll('[data-product-card]');
  const count = filters.querySelector('[data-product-count]');
  const availableCategories = ['all', 'face', 'body'];

  const selectCategory = (category) => {
    let visibleCount = 0;

    cards.forEach((card) => {
      const isVisible = category === 'all' || card.dataset.category === category;
      card.hidden = !isVisible;
      if (isVisible) visibleCount += 1;
    });

    buttons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.productFilter === category));
    });

    count.textContent = `${visibleCount} products`;
  };

  const syncLocation = () => {
    const url = new URL(window.location.href);
    const linkedProduct = document.getElementById(url.hash.slice(1));
    const requestedCategory = url.searchParams.get('category');
    const category = availableCategories.includes(requestedCategory) ? requestedCategory : 'all';

    // Direct product links must remain visible even after browsing a category.
    selectCategory(linkedProduct?.matches('[data-product-card]') ? 'all' : category);

    if (linkedProduct?.matches('[data-product-card]')) {
      linkedProduct.querySelector('details').open = true;
      linkedProduct.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  };

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const url = new URL(window.location.href);
      url.searchParams.set('category', button.dataset.productFilter);
      url.hash = 'collection';
      window.history.replaceState(null, '', url);
      selectCategory(button.dataset.productFilter);
    });
  });

  filters.hidden = false;
  syncLocation();
  window.addEventListener('hashchange', syncLocation);
  window.addEventListener('popstate', syncLocation);
}

if (contactForm) {
  const fields = contactForm.elements;
  const topic = fields.namedItem('topic');
  const requestedTopic = new URLSearchParams(window.location.search).get('topic');

  if (Array.from(topic.options).some((option) => option.value === requestedTopic)) {
    topic.value = requestedTopic;
  }

  const productName = productNames.get(new URLSearchParams(window.location.search).get('product'));

  if (productName) {
    fields.namedItem('message').value = `Hi Almasi, I’d like to know more about ${productName}.`;
  }

  contactForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const subject = 'Almasi Skin enquiry — ' + topic.selectedOptions[0].text;
    const name = fields.namedItem('name').value.trim();
    const email = fields.namedItem('email').value.trim();
    const message = fields.namedItem('message').value.trim();
    const body = [message, '', 'Name: ' + name, 'Email: ' + email].join('\r\n');
    const address = contactForm.getAttribute('action');

    contactForm.querySelector('[data-form-status]').textContent =
      'Your email app handles sending. You can also email us directly using the address above.';
    window.location.href = address + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });
}

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const reveals = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in-view');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08 });

  document.querySelectorAll('[data-reveal]').forEach((element) => reveals.observe(element));
}
