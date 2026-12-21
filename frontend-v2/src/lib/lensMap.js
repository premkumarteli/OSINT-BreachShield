// Builds the displacement map for the SVG refraction filter.
// Red = horizontal offset, green = vertical offset, 128 = no movement.
// Inside the lens, pixels are pulled in from nearer the centre (a convex lens):
// gentle magnification in the middle, strongest bending in a bezel near the rim.
export function makeLensMap(size = 240, bezel = 0.38) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const R = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5 - R) / R;
      const dy = (y + 0.5 - R) / R;
      const r = Math.hypot(dx, dy);
      const i = (y * size + x) * 4;
      let vx = 0;
      let vy = 0;
      if (r < 1 && r > 0) {
        const t = Math.min(1, Math.max(0, (r - (1 - bezel)) / bezel));
        const smooth = t * t * (3 - 2 * t);
        const mag = 0.2 * r + 0.8 * smooth;
        vx = (-dx / r) * mag;
        vy = (-dy / r) * mag;
      }
      img.data[i] = Math.round(128 + vx * 127);
      img.data[i + 1] = Math.round(128 + vy * 127);
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}
