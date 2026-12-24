import { copyFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** El lector de texto del escáner se sirve desde el mismo sitio, sin depender de terceros. */
const lector = (): Plugin => {
  let salida = ''
  return { name: 'lector', apply: 'build', configResolved: c => { salida = path.resolve(c.root, c.build.outDir, 'assets/ocr') }, closeBundle() {
    mkdirSync(salida, { recursive: true })
    const de = (f: string) => copyFileSync(path.join('node_modules', f), path.join(salida, path.basename(f)))
    for (const v of ['', '-simd', '-relaxedsimd']) de(`tesseract.js-core/tesseract-core${v}-lstm.wasm.js`)
    de('tesseract.js/dist/worker.min.js'); de('@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz')
  } }
}
export default defineConfig({ plugins: [react(), lector()], server: { port: 5190, strictPort: true } })
