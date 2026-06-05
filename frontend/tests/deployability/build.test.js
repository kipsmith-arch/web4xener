/**
 * Deployability — Build Verification Test
 *
 * NFR Deployability: Verify that `npm run build` completes without errors.
 * This is a smoke test to catch build regressions early.
 *
 * Run: node tests/deployability/build.test.js
 * Or:  npm run test:build
 */

import { execSync } from 'child_process'
import { existsSync, statSync, readdirSync } from 'fs'
import { resolve } from 'path'

const DIST_DIR = resolve(import.meta.dirname, '../../dist')

// Clean build
console.log('Building project...')
const start = Date.now()
try {
  execSync('npm run build', { cwd: resolve(import.meta.dirname, '../..'), stdio: 'pipe' })
} catch (err) {
  console.error('BUILD FAILED:', err.stderr?.toString() || err.message)
  process.exit(1)
}
const elapsed = Date.now() - start
console.log(`Build completed in ${elapsed}ms`)

// Verify dist directory exists and has content
if (!existsSync(DIST_DIR)) {
  console.error('BUILD FAILED: dist/ directory not created')
  process.exit(1)
}

// Verify key output files exist
const expectedFiles = ['index.html']
for (const file of expectedFiles) {
  const filePath = resolve(DIST_DIR, file)
  if (!existsSync(filePath)) {
    console.error(`BUILD FAILED: dist/${file} not found`)
    process.exit(1)
  }
  const size = statSync(filePath).size
  console.log(`  ✓ dist/${file} (${(size / 1024).toFixed(1)} KB)`)
}

// Verify dist has JS assets
const assetsDir = resolve(DIST_DIR, 'assets')
const jsFiles = existsSync(assetsDir)
  ? readdirSync(assetsDir).filter(name => name.endsWith('.js'))
  : []
if (jsFiles.length === 0) {
  console.error('BUILD FAILED: No JS assets found in dist/assets/')
  process.exit(1)
}
console.log(`  ✓ ${jsFiles.length} JS asset(s) generated`)

console.log(`\n✅ Build verification passed (${elapsed}ms)`)
