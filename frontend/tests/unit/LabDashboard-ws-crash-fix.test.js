/**
 * Spec: fix-labdashboard-ws-crash
 *
 * Static source guards for the two LabDashboard crash fixes:
 *   - H6: loadTaskList() must NOT call websocketService.unsubscribe()
 *     (the method does not exist on the service; subscribe() already
 *     cleans up the prior connection internally). A same-task guard
 *     (currentWsSubId !== taskId) replaces the broken call.
 *   - H7: the vue import block must include nextTick whenever
 *     nextTick() is called in the script (watch(selectedTask) callback
 *     uses it for the UMAP fade-in on WebSocket task completion).
 *
 * Pure static checks + live `rg` drift guards, mirroring the
 * LabDashboard-story15_7.test.js convention (no component mount —
 * LabDashboard mount is flaky under full vitest parallel pool, see
 * deferred-work epic-15-8 notes).
 */

import { describe, test, expect, beforeAll } from 'vitest'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = resolve(__dirname, '../..')
const LAB_DASHBOARD = resolve(FRONTEND_DIR, 'src/views/LabDashboard.vue')

function readSrc(p) {
  return readFileSync(p, 'utf-8')
}

function scriptBlock(src) {
  const m = src.match(/<script[^>]*>([\s\S]*?)<\/script>/)
  return m ? m[1] : ''
}

function rgAvailable() {
  try {
    execFileSync('rg', ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

const RG_PRESENT = rgAvailable()

function tryRg(pattern, globs) {
  if (!RG_PRESENT) {
    throw new Error('ripgrep (rg) not on PATH — install with `apt install ripgrep` or `brew install ripgrep`')
  }
  try {
    const out = execFileSync('rg', ['-nU', '--no-heading', pattern, ...globs], {
      cwd: FRONTEND_DIR,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return out.split('\n').filter(Boolean)
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error('ripgrep (rg) not on PATH — install with `apt install ripgrep` or `brew install ripgrep`')
    }
    if (err.signal) {
      throw new Error(`ripgrep (rg) terminated by signal ${err.signal} — drift guard cannot proceed safely`)
    }
    if (err.status === 1) return []
    throw new Error(
      `ripgrep (rg) failed with status ${err.status ?? '?'}: ${(err.stderr || '').toString().trim() || 'no stderr'}. ` +
      `Drift guard cannot proceed safely; refusing to silently treat as no-matches.`
    )
  }
}

function isCommentLine(rgLine) {
  const code = rgLine.replace(/^[^:]+:\d+:/, '').trimStart()
  if (code.startsWith('<!--')) return true
  if (code.startsWith('//')) return true
  if (code.startsWith('/*')) return true
  if (code.startsWith('*')) return true
  if (code.startsWith('*/')) return true
  return false
}

describe('Spec: fix-labdashboard-ws-crash — LabDashboard static guards', () => {
  let labDashboardSrc
  let labDashboardScript

  beforeAll(() => {
    labDashboardSrc = readSrc(LAB_DASHBOARD)
    labDashboardScript = scriptBlock(labDashboardSrc)
  })

  // ---------- H6: broken unsubscribe call ----------

  test('[H6] script does not call websocketService.unsubscribe(...)', () => {
    expect(labDashboardScript).not.toMatch(/websocketService\s*\.\s*unsubscribe\s*\(/)
  })

  test('[H6] same-task guard present in loadTaskList (currentWsSubId !== taskId)', () => {
    expect(labDashboardScript).toMatch(/currentWsSubId\s*!==\s*taskId/)
  })

  test('[H6] websocketService.subscribe(...) still called (subscription not deleted)', () => {
    expect(labDashboardScript).toMatch(/websocketService\s*\.\s*subscribe\s*\(/)
  })

  // ---------- H7: nextTick import ----------

  test('[H7] vue import block includes nextTick', () => {
    const vueImport = labDashboardScript.match(/import\s*\{([^}]*)\}\s*from\s*['"]vue['"]/)
    expect(vueImport).not.toBeNull()
    expect(vueImport ? vueImport[1] : '').toMatch(/\bnextTick\b/)
  })

  test('[H7] if nextTick() is called in script, it must be in the vue import', () => {
    const usesNextTick = /(^|[^.\w])nextTick\s*\(/.test(labDashboardScript)
    const vueImport = labDashboardScript.match(/import\s*\{([^}]*)\}\s*from\s*['"]vue['"]/)
    const vueImports = vueImport ? vueImport[1] : ''
    if (usesNextTick) {
      expect(vueImports).toMatch(/\bnextTick\b/)
    }
  })

  // ---------- Live rg drift guards (catch regressions across src/) ----------

  test.skipIf(!RG_PRESENT)('[H6 drift] no src file calls websocketService.unsubscribe(...)', () => {
    const hits = tryRg(
      'websocketService\\s*\\.\\s*unsubscribe\\s*\\(',
      ['src/'],
    ).filter(l => !isCommentLine(l))
    expect(hits).toEqual([])
  })

  test.skipIf(!RG_PRESENT)('[H7 drift] every src file that calls nextTick() imports it from vue', () => {
    const callers = tryRg('(^|[^.\\w])nextTick\\s*\\(', ['src/'])
      .filter(l => !isCommentLine(l))
    for (const line of callers) {
      const file = line.replace(/:\d+:.*/, '')
      const src = readSrc(resolve(FRONTEND_DIR, file))
      const script = scriptBlock(src)
      const usesNextTick = /(^|[^.\w])nextTick\s*\(/.test(script)
      if (!usesNextTick) continue
      const vueImport = script.match(/import\s*\{([^}]*)\}\s*from\s*['"]vue['"]/)
      expect(
        vueImport && /\bnextTick\b/.test(vueImport[1]),
        `${file} calls nextTick() but does not import it from 'vue'`,
      ).toBe(true)
    }
  })
})
