const analysis = document.querySelector('[data-skin-analysis]');

if (analysis) {
  const stage = analysis.querySelector('.ds-face-stage');
  const portrait = analysis.querySelector('.ds-analysis-portrait');
  const map = analysis.querySelector('.ds-face-map');
  const replay = analysis.querySelector('[data-replay-scan]');
  const signals = [...analysis.querySelectorAll('[data-face-point]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let finishTimer;

  function drawConnections() {
    const bounds = stage.getBoundingClientRect();
    const image = portrait.getBoundingClientRect();
    if (!bounds.width || !image.width) return;
    map.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
    map.innerHTML = signals.map(signal => {
      const [sourceX, sourceY] = signal.dataset.facePoint.split(',').map(Number);
      const label = signal.getBoundingClientRect();
      const left = signal.closest('.ds-signals-left') !== null;
      const x = image.left - bounds.left + sourceX / 800 * image.width;
      const y = image.top - bounds.top + sourceY / 1200 * image.height;
      const endX = (left ? label.right : label.left) - bounds.left;
      const endY = label.bottom - bounds.top;
      const elbowX = endX + (left ? 14 : -14);
      return `<g class="ds-leader"><path d="M${x.toFixed(1)} ${y.toFixed(1)} L${elbowX.toFixed(1)} ${endY.toFixed(1)} H${endX.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2"/></g>`;
    }).join('');
  }

  function playScan() {
    clearTimeout(finishTimer);
    drawConnections();
    analysis.dataset.state = 'scanning';
    replay.disabled = true;
    finishTimer = setTimeout(() => {
      analysis.dataset.state = 'complete';
      replay.disabled = false;
    }, reducedMotion.matches ? 0 : 2800);
  }

  new ResizeObserver(drawConnections).observe(stage);
  portrait.addEventListener('load', drawConnections);
  document.fonts.ready.then(drawConnections);
  replay.addEventListener('click', playScan);
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      playScan();
      observer.disconnect();
    }
  }, { threshold: .2 });
  observer.observe(stage);
}
