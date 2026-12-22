// The canvas covers the chest-width print area on an 800 x 1000 portrait.
// Sample only this part of the original sheet to preserve the fabric lighting.
export function printShirt(canvas, image, shot, name, number, keeper) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const cellWidth = image.naturalWidth / shot.cols;
  const cellHeight = image.naturalHeight / (shot.cols === 3 ? 1 : 2);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(image, (shot.x + .25) * cellWidth, (shot.y + .28) * cellHeight,
    cellWidth * .5, cellHeight * .4, 0, 0, width, height);
  const cloth = ctx.getImageData(0, 0, width, height).data;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2 + shot.offsetX, shot.offsetY);
  ctx.textAlign = 'center';
  ctx.fillStyle = keeper ? '#252321' : '#e0bc76';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText(name.toUpperCase(), 0, 100, 266);
  if (number != null) {
    ctx.scale(.64, 1);
    ctx.font = 'bold 260px Arial, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.strokeText(number, 0, 320, 365);
    ctx.fillText(number, 0, 320, 365);
  }
  ctx.restore();

  // Curve the lettering over the shoulders and carry folds into the gold foil.
  const ink = ctx.getImageData(0, 0, width, height).data;
  const result = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const side = (x - width / 2 - shot.offsetX) / 135;
      const light = cloth[i + 1] - (keeper ? 193 : 24);
      const curve = side ** 2 * (y < 120 + shot.offsetY ? 14 : 5);
      const row = y - Math.round(curve + side * 2 + Math.max(-2, Math.min(2, light / 24)));
      if (row < 0 || row >= height) continue;
      const source = (row * width + x) * 4;
      if (!ink[source + 3]) continue;
      const shade = Math.max(.5, Math.min(1.22, 1 + light * .011 - side ** 2 * .18));
      for (let c = 0; c < 3; c++) result.data[i + c] = ink[source + c] * shade;
      result.data[i + 3] = ink[source + 3] * .95 * cloth[i + 3] / 255;
    }
  }
  ctx.putImageData(result, 0, 0);
}
