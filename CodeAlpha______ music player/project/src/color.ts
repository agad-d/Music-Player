/* ====================================================================
   color.ts — Extract a dominant color from album artwork so the UI can
   adapt dynamically. Uses an offscreen canvas to downscale the image and
   average pixel colors, with a fallback to the song's declared color.
   ==================================================================== */

export interface DominantColor {
  primary: string;
  secondary: string;
  isDark: boolean;
}

export async function extractDominantColor(imgUrl: string, fallback: string, fallback2: string): Promise<DominantColor> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imgUrl;
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('img'));
    });
    const size = 24;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    // Bucket colors and find the most vibrant dominant cluster.
    let r = 0, g = 0, b = 0, count = 0;
    let r2 = 0, g2 = 0, b2 = 0, count2 = 0;
    for (let i = 0; i < data.length; i += 4) {
      const cr = data[i], cg = data[i + 1], cb = data[i + 2];
      const max = Math.max(cr, cg, cb), min = Math.min(cr, cg, cb);
      const sat = max === 0 ? 0 : (max - min) / max;
      if (sat > 0.25) {
        r += cr; g += cg; b += cb; count++;
      } else {
        r2 += cr; g2 += cg; b2 += cb; count2++;
      }
    }
    if (count === 0) { r = r2; g = g2; b = b2; count = count2 || 1; }
    const primary = `rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})`;
    const secondary = count2 ? `rgb(${Math.round(r2 / count2)}, ${Math.round(g2 / count2)}, ${Math.round(b2 / count2)})` : fallback2;
    const lum = (0.299 * (r / count) + 0.587 * (g / count) + 0.114 * (b / count)) / 255;
    return { primary, secondary, isDark: lum < 0.5 };
  } catch {
    return { primary: fallback, secondary: fallback2, isDark: true };
  }
}
