/**
 * Обрезка чёрных полей у карты /public/pitch/map.png.
 * Результат: /public/pitch/map-cropped.png (только область карты, без scale).
 * Запуск: node scripts/crop-pitch-map.mjs
 * Требует: npm install sharp --save-dev
 */
import sharp from 'sharp'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const src = path.join(root, 'public/pitch/map.png')
const dest = path.join(root, 'public/pitch/map-cropped.png')

await sharp(src)
  .trim({ threshold: 20 })
  .toFile(dest)

console.log('Cropped: public/pitch/map-cropped.png')
