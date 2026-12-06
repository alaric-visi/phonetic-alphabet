import { hexFor } from './colors';
import type { Token } from './convert';
import { groupWords } from './convert';

export interface TileBox {
  char: string;
  word: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  width: number;
  height: number;
  tiles: TileBox[];
}

export const IMG = {
  maxWidth: 1080,
  pad: 40,
  header: 70,
  tileH: 100,
  minTileW: 104,
  gap: 12,
  rowGap: 14,
  wordGap: 28,
} as const;

/**
 * Pure layout: words flow left to right and wrap; each new input word
 * starts on a new line. `measure` returns the pixel width of a label.
 */
export function layoutTiles(tokens: readonly Token[], measure: (text: string) => number): Layout {
  const tiles: TileBox[] = [];
  const inner = IMG.maxWidth - IMG.pad * 2;
  let y = IMG.pad + IMG.header;
  let widest = 0;

  for (const group of groupWords(tokens)) {
    let x = 0;
    for (const t of group) {
      const char = t.kind === 'char' ? t.char : t.kind === 'other' ? t.char : '';
      const word = t.kind === 'char' ? t.word : '—';
      const w = Math.max(IMG.minTileW, Math.ceil(measure(word)) + 28);
      if (x > 0 && x + w > inner) {
        x = 0;
        y += IMG.tileH + IMG.rowGap;
      }
      tiles.push({ char, word, x: IMG.pad + x, y, w, h: IMG.tileH });
      x += w + IMG.gap;
      widest = Math.max(widest, x - IMG.gap);
    }
    y += IMG.tileH + IMG.wordGap;
  }

  const width = Math.max(480, Math.min(IMG.maxWidth, widest + IMG.pad * 2));
  return { width, height: y - IMG.wordGap + IMG.pad, tiles };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw the tiles to a PNG blob. */
export async function renderImage(tokens: readonly Token[], caption: string, theme: 'dark' | 'light'): Promise<Blob> {
  await document.fonts?.ready;
  const scale = 2;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  const wordFont = '600 18px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.font = wordFont;
  const layout = layoutTiles(tokens, (t) => ctx.measureText(t).width);

  canvas.width = layout.width * scale;
  canvas.height = layout.height * scale;
  ctx.scale(scale, scale);

  const light = theme === 'light';
  ctx.fillStyle = light ? '#f3f3f5' : '#000';
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Header: caption in the pixel font, with a mosaic strip.
  const stripe = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
  stripe.forEach((c, i) => {
    ctx.fillStyle = hexFor(c, theme);
    ctx.fillRect(IMG.pad + i * 14, IMG.pad, 12, 12);
  });
  ctx.fillStyle = light ? '#111' : '#fff';
  ctx.font = '400 26px Silkscreen, monospace';
  ctx.textBaseline = 'top';
  let title = caption.replace(/\s+/g, ' ').trim();
  while (title.length > 1 && ctx.measureText(title).width > layout.width - IMG.pad * 2) title = `${title.slice(0, -2)}…`;
  ctx.fillText(title, IMG.pad, IMG.pad + 22);

  for (const t of layout.tiles) {
    const c = t.char ? hexFor(t.char, theme) : '#888';
    roundRect(ctx, t.x, t.y, t.w, t.h, 12);
    ctx.fillStyle = light ? '#fff' : '#000';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = c;
    ctx.font = '400 40px Silkscreen, monospace';
    ctx.fillText(t.char, t.x + t.w / 2, t.y + 54);
    ctx.fillStyle = light ? '#111' : '#fff';
    ctx.font = wordFont;
    ctx.fillText(t.word, t.x + t.w / 2, t.y + 84);
    ctx.textAlign = 'start';
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), 'image/png'),
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function imageFilename(text: string): string {
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return `phonetic-${slug || 'text'}.png`;
}
