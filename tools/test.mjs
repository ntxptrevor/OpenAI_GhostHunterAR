import {readdirSync} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { root } from './assets.mjs'

// Every suite has an isolated process because several replace browser globals or clocks.
const suites = readdirSync(root).filter(f => /^(?:[a-z0-9-]+-)?tests\.mjs$/.test(f)).sort()
const failures = []
for (const script of ['tools/verify.mjs', 'tools/check-assets.mjs', 'tools/check-library.mjs', ...suites]) {
  console.log('\n' + script)
  const check = spawnSync(process.execPath, [script], { cwd: root, stdio: 'inherit', timeout: 60000 })
  if (check.error) console.error(check.error.message)
  if (check.status !== 0) failures.push(script)
}
if (failures.length) {
  console.error('\nFailed:', failures.join(', '))
  process.exitCode = 1
} else {
  console.log('\nRuntime assets and all ' + suites.length + ' game suites passed.')
}
