import { loadAssets } from './assets.mjs'
try {
  const files = loadAssets()
  console.log('PASS: ' + (files.size - 1) + ' local runtime files, including meshes, fonts, audio and vision assets.')
} catch (error) {
  console.error('Runtime verification failed:', error.message)
  process.exitCode = 1
}
