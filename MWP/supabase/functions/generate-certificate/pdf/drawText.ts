// @ts-nocheck
import { PDFPage, rgb } from "npm:pdf-lib";

/** Цвет текста */
export const TEXT_COLOR = rgb(0.1, 0.1, 0.2);

/** Helper: подгонка размера шрифта под ширину */
export function fitFontSizeToWidth(
  font: any,
  text: string,
  startSize: number,
  minSize: number,
  maxWidth: number,
): number {
  let size = startSize;
  while (size > minSize) {
    const textWidth = font.widthOfTextAtSize(text, size);
    if (textWidth <= maxWidth) break;
    size -= 0.5;
  }
  return Math.max(size, minSize);
}

/**
 * Helper: рисование текста с align и правильным использованием X
 * - center: X — это центр (anchor), рисуем от (X - width/2)
 * - left:   X — это левый край
 */
export function drawTextAligned(
  page: PDFPage,
  font: any,
  text: string,
  x: number,
  y: number,
  size: number,
  maxWidth: number,
  color: any,
  align: "center" | "left",
): void {
  // если текст длиннее maxWidth даже после fit — режем размером ниже минимального не будем,
  // просто отрисуем как есть (но fitFontSizeToWidth обычно спасает)
  const textWidth = font.widthOfTextAtSize(text, size);

  let drawX = x;
  if (align === "center") {
    drawX = x - textWidth / 2;
  }

  page.drawText(text, {
    x: drawX,
    y,
    size,
    font,
    color,
    // maxWidth тут можно использовать для переносов, но нам переносы не нужны
  });
}

