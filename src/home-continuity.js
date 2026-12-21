const story = document.querySelector('[data-home-story]');

if (story) {
  const hero = story.querySelector('.home-hero');
  const photo = hero.querySelector('.hero-media img');
  const stars = story.querySelector('img.collection-body-stars');
  const canvas = document.createElement('canvas');
  canvas.className = 'collection-body-stars constellation-continuity';
  canvas.setAttribute('aria-hidden', 'true');
  stars.before(canvas);
  const context = canvas.getContext('2d');
  const sourceLayer = document.createElement('canvas');
  let sourceReady = false;

  function prepareSource() {
    if (sourceReady) return;
    sourceLayer.width = stars.naturalWidth;
    sourceLayer.height = stars.naturalHeight;
    const sourceContext = sourceLayer.getContext('2d');
    sourceContext.drawImage(stars, 0, 0);
    // The source artwork is cropped through its outer arm. Feather those last
    // star clusters instead of exposing the rectangular image edge after warping.
    const edge = sourceContext.createLinearGradient(stars.naturalWidth - 76, 0, stars.naturalWidth, 0);
    edge.addColorStop(0, '#fff');
    edge.addColorStop(.3, '#fffffff0');
    edge.addColorStop(.7, '#ffffff55');
    edge.addColorStop(1, '#ffffff00');
    sourceContext.globalCompositeOperation = 'destination-in';
    sourceContext.fillStyle = edge;
    sourceContext.fillRect(0, 0, sourceLayer.width, sourceLayer.height);
    sourceReady = true;
  }

  const interpolate = (value, points) => {
    if (value <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      if (value <= points[i][0]) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        return y0 + (y1 - y0) * (value - x0) / (x1 - x0);
      }
    }
    return points.at(-1)[1];
  };

  // Map one source triangle to one destination triangle. This registers the
  // existing star artwork to the photograph without changing either asset.
  function drawTriangle(source, destination) {
    const [s0, s1, s2] = source;
    const [d0, d1, d2] = destination;
    const u = [s1[0] - s0[0], s1[1] - s0[1]];
    const v = [s2[0] - s0[0], s2[1] - s0[1]];
    const p = [d1[0] - d0[0], d1[1] - d0[1]];
    const q = [d2[0] - d0[0], d2[1] - d0[1]];
    const determinant = u[0] * v[1] - u[1] * v[0];
    const a = (p[0] * v[1] - q[0] * u[1]) / determinant;
    const b = (p[1] * v[1] - q[1] * u[1]) / determinant;
    const c = (q[0] * u[0] - p[0] * v[0]) / determinant;
    const d = (q[1] * u[0] - p[1] * v[0]) / determinant;
    context.save();
    context.beginPath();
    destination.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
    context.closePath();
    context.clip();
    context.transform(a, b, c, d, d0[0] - a * s0[0] - c * s0[1], d0[1] - b * s0[0] - d * s0[1]);
    context.drawImage(sourceLayer, 0, 0);
    context.restore();
  }

  function alignConstellation() {
    const width = hero.clientWidth;
    const height = hero.clientHeight;
    if (!context || !photo.naturalWidth || !stars.naturalWidth || !width || !height) return;
    prepareSource();

    // The mobile photo is the original frame cropped at x=790, with no resize.
    // Match object-fit: cover and object-position from the visible photo.
    const mobile = photo.currentSrc.includes('almasi-hero-mobile');
    const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
    const positions = getComputedStyle(photo).objectPosition.split(' ').map(parseFloat);
    const left = (width - photo.naturalWidth * scale) * positions[0] / 100;
    const top = (height - photo.naturalHeight * scale) * positions[1] / 100;

    const seam = Math.min(1024, (height - top) / scale);
    const crop = interpolate(seam, [[780, 78], [800, 82], [805, 90], [820, 100], [850, 125], [1024, 125]]);
    const shoulder = interpolate(seam, [[780, 1012], [800, 1013], [805, 762], [810, 746], [820, 724], [850, 685], [880, 659], [910, 637], [940, 618], [970, 600], [1000, 587], [1024, 577]]);
    const shoulderSource = interpolate(crop, [[78, 852], [82, 816], [90, 648], [100, 620], [125, 588]]);
    const arm = interpolate(seam, [[780, 1320], [850, 1270], [910, 1220], [970, 1180], [1024, 1145]]);
    const wristRight = interpolate(seam, [[780, 1460], [850, 1445], [910, 1430], [970, 1415], [1024, 1400]]);
    const ratio = 1536 / stars.naturalWidth;
    // Keep the seam fixed while giving the torso adult proportions below it.
    const bodyZoom = 1.38;
    const bodyAnchor = 1120;
    const drawingHeight = (stars.naturalHeight - crop) * ratio * bodyZoom;
    const cssWidth = 1536 * scale;
    const cssHeight = drawingHeight * scale;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(cssWidth * density);
    canvas.height = Math.ceil(cssHeight * density);
    Object.assign(canvas.style, {
      width: `${cssWidth}px`, height: `${cssHeight}px`,
      left: `${left - (mobile ? 790 * scale : 0)}px`, top: '0px'
    });
    context.setTransform(density * scale, 0, 0, density * scale, 0, 0);
    context.globalCompositeOperation = 'lighter';
    const columns = [0, shoulderSource, 920, 1090, stars.naturalWidth - 62, stars.naturalWidth];
    const targets = [0, shoulder, 1015, arm, wristRight, 1536];
    const rows = [];
    for (let y = crop; y < stars.naturalHeight; y += 28) rows.push(y);
    rows.push(stars.naturalHeight);
    const vertex = (column, row) => {
      const x = columns[column];
      const y = rows[row];
      const progress = Math.min(1, (y - crop) / 360);
      const blend = progress * progress * (3 - 2 * progress);
      const enlargedX = bodyAnchor + (x * ratio - bodyAnchor) * bodyZoom;
      const enlargedY = (y - crop) * ratio * bodyZoom;
      // Carry the photographed wrist's inward angle into the raised star arm.
      const wristSlope = column === 3 ? .3 : column === 4 ? .16 : 0;
      const seamX = targets[column] - enlargedY * wristSlope;
      return [seamX * (1 - blend) + enlargedX * blend, enlargedY];
    };
    for (let row = 0; row < rows.length - 1; row++) {
      for (let column = 0; column < columns.length - 1; column++) {
        const source = [[columns[column], rows[row]], [columns[column + 1], rows[row]], [columns[column + 1], rows[row + 1]], [columns[column], rows[row + 1]]];
        const destination = [vertex(column, row), vertex(column + 1, row), vertex(column + 1, row + 1), vertex(column, row + 1)];
        drawTriangle([source[0], source[1], source[2]], [destination[0], destination[1], destination[2]]);
        drawTriangle([source[0], source[2], source[3]], [destination[0], destination[2], destination[3]]);
      }
    }
    stars.hidden = true;
    story.dataset.continuityReady = 'true';
  }

  const observer = new ResizeObserver(alignConstellation);
  observer.observe(hero);
  photo.addEventListener('load', alignConstellation);
  stars.addEventListener('load', alignConstellation);
  document.fonts.ready.then(alignConstellation);
  alignConstellation();
}
