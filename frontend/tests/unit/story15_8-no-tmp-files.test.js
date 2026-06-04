/**
 * Story 15.8 - .tmp 孤儿回归守卫
 * @see frontend/tests/unit/LabDashboard-story15_7.test.js#tryRg
 *
 * 目的:
 *   防止 `frontend/src/`、`frontend/tests/` 中再次出现 `.tmp` 孤儿文件
 *   (epic 14/15 改造期间曾有 App.vue.tmp / AdminPage.vue.tmp 残留)。
 *
 * 约定:
 *   - vitest cwd 为 `frontend/`(由 frontend/vitest.config.js 决定);
 *     所有 execFileSync 命令的相对路径均以 `frontend/` 为根。
 *   - 注: tryRg helper copy-paste 自 LabDashboard-story15_7 (module-local 未导出)
 *     若上游 tryRg 重构,本文件需同步更新。
 */
import { describe, test, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const FRONTEND_DIR = resolve(import.meta.dirname, '../..')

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

describe('Story 15.8 — .tmp orphan regression guard', () => {
  test('frontend/src 不应包含任何 .tmp 文件', () => {
    const out = execFileSync('find', ['src', '-name', '*.tmp'], {
      cwd: FRONTEND_DIR,
      encoding: 'utf-8',
    }).trim()
    expect(out).toBe('')
  })

  test('frontend/tests 不应包含任何 .tmp 文件', () => {
    const out = execFileSync('find', ['tests', '-name', '*.tmp'], {
      cwd: FRONTEND_DIR,
      encoding: 'utf-8',
    }).trim()
    expect(out).toBe('')
  })

  test.skipIf(!RG_PRESENT)('frontend/src 中不应有 import/from "*.tmp" 引用', () => {
    const hits = tryRg(
      '(from\\s+[\'"])@?/.*\\.tmp[\'"]',
      ['src', '--type', 'vue', '--type', 'js']
    )
    expect(hits).toEqual([])
  })
})
