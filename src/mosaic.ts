import { NEONS } from './colors';
import { reducedMotion } from './dom';

/** Neverthink-style shimmering pixel mosaic behind the wordmark. */
export function startMosaic(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const CELL = 22;
  let cols = 0;
  let rows = 0;
  let cells: number[] = [];

  const colour = () => Math.floor(Math.random() * NEONS.length);

  function resize(): void {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(rect.width * dpr);
    canvas.height = Math.ceil(rect.height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(rect.width / CELL);
    rows = Math.ceil(rect.height / CELL);
    cells = Array.from({ length: cols * rows }, colour);
    drawAll();
  }

  function drawCell(i: number): void {
    const x = (i % cols) * CELL;
    const y = Math.floor(i / cols) * CELL;
    ctx!.fillStyle = NEONS[cells[i] as number] as string;
    ctx!.fillRect(x, y, CELL, CELL);
  }

  function drawAll(): void {
    for (let i = 0; i < cells.length; i++) drawCell(i);
  }

  resize();
  new ResizeObserver(resize).observe(canvas);

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e?.isIntersecting ?? true)).observe(canvas);

  window.setInterval(() => {
    if (!visible || reducedMotion() || document.hidden || cells.length === 0) return;
    for (let n = 0; n < Math.max(3, cells.length / 60); n++) {
      const i = Math.floor(Math.random() * cells.length);
      cells[i] = colour();
      drawCell(i);
    }
  }, 140);
}
