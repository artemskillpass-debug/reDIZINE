/**
 * Конвертирует PNG из public/ в WebP для меньшего веса на проде.
 * Запуск: node scripts/optimize-public-images.mjs
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.resolve(import.meta.dirname, '..')
const PUBLIC = path.join(ROOT, 'public')

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const out = []
  for (const e of entries) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...(await walk(full)))
    else if (e.isFile() && e.name.toLowerCase().endsWith('.png')) out.push(full)
  }
  return out
}

async function main() {
  const pngFiles = await walk(PUBLIC)
  if (!pngFiles.length) {
    console.log('PNG не найдены в public/')
    return
  }

  let saved = 0
  for (const pngPath of pngFiles) {
    const webpPath = pngPath.replace(/\.png$/i, '.webp')
    const bufIn = await fs.readFile(pngPath)
    const bufOut = await sharp(bufIn)
      .webp({ quality: 82, effort: 5 })
      .toBuffer()

    await fs.writeFile(webpPath, bufOut)
    const before = bufIn.length
    const after = bufOut.length
    saved += before - after
    console.log(
      `${path.relative(ROOT, pngPath)} → ${path.relative(ROOT, webpPath)}  ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`,
    )
  }

  console.log(`\nИтого экономия: ${(saved / 1024 / 1024).toFixed(2)} MB`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
