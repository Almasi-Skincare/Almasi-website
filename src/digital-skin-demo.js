const analysis = document.querySelector('[data-skin-analysis]');

if (analysis) {
  const stage = analysis.querySelector('.ds-face-stage');
  const guides = stage.querySelector('.ds-skin-guides');
  const zones = new Map(Array.from(stage.querySelectorAll('[data-skin-zone]'), zone => [
    zone.dataset.skinZone, zone
  ]));
  const connections = Array.from(stage.querySelectorAll('[data-skin-guide]'), reading => {
    const zone = zones.get(reading.dataset.skinGuide);
    const line = document.createElement('span');
    line.className = 'ds-skin-guide';
    line.style.setProperty('--accent', getComputedStyle(zone).getPropertyValue('--accent'));
    guides.append(line);
    return { score: reading.querySelector('.ds-score'), zone, line };
  });

  function positionGuides() {
    const stageBounds = stage.getBoundingClientRect();
    const positions = connections.map(({ score, zone, line }) => {
      const scoreBounds = score.getBoundingClientRect();
      const zoneBounds = zone.getBoundingClientRect();
      const scoreX = scoreBounds.x + scoreBounds.width / 2;
      const scoreY = scoreBounds.y + scoreBounds.height / 2;
      const xDistance = zoneBounds.x + zoneBounds.width / 2 - scoreX;
      const yDistance = zoneBounds.y + zoneBounds.height / 2 - scoreY;
      const angle = Math.atan2(yDistance, xDistance);
      const radius = scoreBounds.width / 2;
      return {
        line,
        x: scoreX - stageBounds.x + Math.cos(angle) * radius,
        y: scoreY - stageBounds.y + Math.sin(angle) * radius,
        length: Math.max(0, Math.hypot(xDistance, yDistance) - radius),
        angle
      };
    });
    for (const { line, x, y, length, angle } of positions) {
      line.style.left = `${x}px`;
      line.style.top = `${y}px`;
      line.style.width = `${length}px`;
      line.style.transform = `rotate(${angle}rad)`;
    }
  }

  positionGuides();
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(positionGuides);
    resize.observe(stage);
    for (const list of stage.querySelectorAll('.ds-reading-panel')) resize.observe(list);
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        analysis.setAttribute('data-visible', '');
        observer.disconnect();
      }
    }, { threshold: 0.2 });
    observer.observe(stage);
  }
}
