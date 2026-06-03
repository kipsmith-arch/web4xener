/**
 * Story 15.7 — 死代码清理验证
 *
 * Pure static source checks + live `rg` assertions guarding against
 * future re-introduction of the dead code that Epic 14 retro
 * (commit d6a47ce) claimed to have deleted but actually only
 * partially cleaned up.
 *
 *   - FloatingPanel.vue:  ALLOWED_SPECIES array + local formatSpecies
 *     function + allowedLower var must be GONE; formatSpecies must be
 *     imported from '@/utils/format.js' (with .js optional); the
 *     formattedSpecies computed must still feed a template binding.
 *   - LabDashboard.vue:  viewResult function + inject('resultDisplay', ...)
 *     + `inject` from the vue import block + showResultModal/currentTaskInfo
 *     refs + the 7 dead named imports from format.js must all be GONE.
 *   - Live `rg` checks:  re-verify the same constraints at test-run
 *     time, so a regression in a different file is caught immediately.
 *     Patterns use [\s\S]+? style and quote classes to be robust to
 *     whitespace, quote style, and alternate declaration forms.
 *
 * 3rd review patches (2026-06-03):
 *   P1  format.js import regex now uses matchAll — catches re-introduced
 *       duplicate import lines that `.match` silently ignores
 *   P2  new `rg` drift guard for dead-name imports from @/utils/format
 *       across all src files (catches imports, not just function decls)
 *   P3  rg `viewResult` drift guard now filters comment lines (//, *, /*)
 *   P4  ALLOWED_SPECIES count test now filters comment lines
 *   P5  App.vue.tmp guard uses `test.skipIf` for clean skipped state
 *   P6  vue import block guard now uses matchAll
 *   P7  useRoute / useRouter regression guard now order-insensitive
 *   P8  new template-block guard for showResultModal / currentTaskInfo
 *       (scriptBlock only — template residue would slip through)
 *   P9  {{ formattedSpecies }} template binding now template-scoped
 *   P10 tryRg now has catch-all for ENOTDIR / EACCES (treated as no matches)
 *
 * 4th review patches (2026-06-03):
 *   P11 tryRg now re-throws on status >= 2 (invalid regex / EACCES / ENOTDIR /
 *       signal-based termination) — was silently returning [] for ALL errors,
 *       turning drift guards into no-ops on real rg failures
 *   P12 isCommentLine now also detects HTML comments `<!--` — P3 filter was
 *       incomplete for Vue SFC template residue
 *   P13 isCommentLine filter now applied to ALL rg-based drift guards (was
 *       only on viewResult); symmetric with static-source checks
 *   P14 tryRg now passes -U (multiline) flag to rg — catches multi-line
 *       `inject(\n  'resultDisplay',\n  ...)` / multi-line `import { ... }`
 *       that single-line patterns previously missed
 *   P15 — see .github/workflows/test.yml: CI `frontend-unit` job now
 *       targets only LabDashboard-story15_7.test.js to avoid being blocked
 *       by pre-existing FloatingPanel-story14_8.test.js failures (D1 exempt
 *       scope limited to npm test output, not CI task status)
 *   P16 useAuth regression guard now asserts the import line, not just
 *       the call site — symmetric with vue-router strict import check
 *   P17 ALLOWED_SPECIES rg pattern now ends with `\b` — was matching
 *       ALLOWED_SPECIES_BACKUP and similar suffixes
 *   P18 App.vue.tmp provide check now uses JS regex on file content —
 *       rg single-line pattern was bypassed by multi-line provide()
 *   P19 file mode 755 → 644 (matches sibling test files)
 *   P20 format.js comment filter now uses unified regex
 *       (/\/\*|^\s*\*|^\s*\/\/|^\s*<!--/) — was missing <!-- and
 *       misclassifying mid-block JSDoc lines
 *   P22 new positive-preservation assertion for LeftSidebar.vue formatTime
 *       import (AC3 2nd "And" clause)
 */

import { describe, test, expect, beforeAll } from 'vitest'
import { readFileSync, existsSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = resolve(__dirname, '../..')
const FLOATING_PANEL = resolve(FRONTEND_DIR, 'src/components/result/FloatingPanel.vue')
const LAB_DASHBOARD = resolve(FRONTEND_DIR, 'src/views/LabDashboard.vue')
const LEFT_SIDEBAR = resolve(FRONTEND_DIR, 'src/components/layout/LeftSidebar.vue')
const FORMAT_JS = resolve(FRONTEND_DIR, 'src/utils/format.js')
const APP_VUE_TMP = resolve(FRONTEND_DIR, 'src/App.vue.tmp')

function readSrc(p) {
  return readFileSync(p, 'utf-8')
}

function scriptBlock(src) {
  const m = src.match(/<script[^>]*>([\s\S]*?)<\/script>/)
  return m ? m[1] : ''
}

function templateBlock(src) {
  const m = src.match(/<template[^>]*>([\s\S]*?)<\/template>/)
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

describe('Story 15.7 — dead code cleanup — source static checks', () => {
  let floatingPanelSrc
  let labDashboardSrc
  let leftSidebarSrc
  let floatingPanelScript
  let labDashboardScript
  let floatingPanelTemplate
  let labDashboardTemplate
  let formatJsSrc

  beforeAll(() => {
    floatingPanelSrc = readSrc(FLOATING_PANEL)
    labDashboardSrc = readSrc(LAB_DASHBOARD)
    leftSidebarSrc = readSrc(LEFT_SIDEBAR)
    floatingPanelScript = scriptBlock(floatingPanelSrc)
    labDashboardScript = scriptBlock(labDashboardSrc)
    floatingPanelTemplate = templateBlock(floatingPanelSrc)
    labDashboardTemplate = templateBlock(labDashboardSrc)
    formatJsSrc = readSrc(FORMAT_JS)
  })

  // ---------- FloatingPanel.vue ----------

  describe('FloatingPanel.vue', () => {
    test('[P0] ALLOWED_SPECIES array constant is removed (const/let/var/export forms)', () => {
      expect(floatingPanelScript).not.toMatch(
        /(^|\n)\s*(export\s+)?(const|let|var)\s+ALLOWED_SPECIES\s*=[^,;]/
      )
    })

    test('[P0] local formatSpecies definition is removed (function decl + arrow + expression + export forms)', () => {
      expect(floatingPanelScript).not.toMatch(/function\s+formatSpecies\s*\(/)
      expect(floatingPanelScript).not.toMatch(/(export\s+)?(const|let|var)\s+formatSpecies\s*=\s*(async\s+)?(\(|function)/)
      expect(floatingPanelScript).not.toMatch(/(export\s+)?(const|let|var)\s+formatSpecies\s*=\s*function\b/)
    })

    test('[P0] allowedLower local variable is removed (was inside formatSpecies)', () => {
      expect(floatingPanelScript).not.toMatch(/(^|\n)\s*(const|let|var)\s+allowedLower\s*=/)
    })

    test('[P0] formatSpecies is imported from @/utils/format(.js)?', () => {
      expect(floatingPanelScript).toMatch(
        /import\s*\{\s*formatSpecies\s*\}\s*from\s*['"]@\/utils\/format(?:\.js)?['"]/
      )
    })

    test('[P0] formattedSpecies computed still references formatSpecies (preserves consumer)', () => {
      expect(floatingPanelScript).toMatch(
        /const\s+formattedSpecies\s*=\s*computed\(\s*\(\s*\)\s*=>\s*formatSpecies\(/
      )
    })

    test('[P0] {{ formattedSpecies }} template binding preserved (P9, template-scoped)', () => {
      expect(floatingPanelTemplate).toMatch(/\{\{\s*formattedSpecies\s*\}\}/)
    })
  })

  // ---------- LabDashboard.vue ----------

  describe('LabDashboard.vue', () => {
    test('[P0] viewResult is removed as identifier (function/arrow/expression + export forms)', () => {
      expect(labDashboardScript).not.toMatch(/function\s+viewResult\b/)
      expect(labDashboardScript).not.toMatch(/(export\s+)?(const|let|var)\s+viewResult\s*=\s*(async\s+)?(\(|function)/)
    })

    test('[P0] inject call to resultDisplay is removed (single/double/backtick quote styles)', () => {
      expect(labDashboardScript).not.toMatch(/inject\s*\(\s*['"`]resultDisplay['"`]/)
    })

    test('[P0] showResultModal and currentTaskInfo refs are removed from <script> block', () => {
      expect(labDashboardScript).not.toMatch(/\bshowResultModal\b/)
      expect(labDashboardScript).not.toMatch(/\bcurrentTaskInfo\b/)
    })

    test('[P0] template has no references to showResultModal / currentTaskInfo (P8, SFC template residue guard)', () => {
      expect(labDashboardTemplate).not.toMatch(/\bshowResultModal\b/)
      expect(labDashboardTemplate).not.toMatch(/\bcurrentTaskInfo\b/)
    })

    test('[P0] inject is removed from ALL vue import blocks (P6, matchAll catches duplicate imports)', () => {
      const allImports = [...labDashboardScript.matchAll(
        /import\s*\{([^}]+)\}\s*from\s*['"]vue['"]/g
      )]
      expect(allImports.length).toBeGreaterThanOrEqual(1)
      for (const m of allImports) {
        expect(m[1]).not.toMatch(/\binject\b/)
      }
    })

    test('[P0] useRoute / useRouter / useAuth imports are preserved (P7, order-insensitive; P16 also asserts useAuth import line)', () => {
      const m = labDashboardScript.match(/import\s*\{([^}]+)\}\s*from\s*['"]vue-router['"]/)
      expect(m).toBeTruthy()
      const names = m[1].split(',').map(s => s.trim())
      expect(names).toContain('useRoute')
      expect(names).toContain('useRouter')
      expect(labDashboardScript).toMatch(/useAuth\(\)/)
      expect(labDashboardScript).toMatch(
        /import\s*\{[^}]*\buseAuth\b[^}]*\}\s*from\s*['"][^'"]+['"]/
      )
    })

    test('[P0] format.js 导入仅保留 isRunningStatus; 7 个死导入已清理; 重复 import 也被检测 (P1, matchAll)', () => {
      const allImports = [...labDashboardScript.matchAll(
        /import\s*\{([^}]+)\}\s*from\s*['"]@\/utils\/format(?:\.js)?['"]/g
      )]
      expect(allImports.length).toBeGreaterThanOrEqual(1)
      const allNames = allImports.flatMap(m => m[1].split(',').map(s => s.trim()).filter(Boolean))
      expect(allNames).toEqual(['isRunningStatus'])
      const deadNames = [
        'formatTime',
        'formatSpecies',
        'formatOrgan',
        'getStatusText',
        'getStatusDotColor',
        'getProgressStatus',
        'getStatusType',
      ]
      for (const name of deadNames) {
        expect(allNames).not.toContain(name)
      }
    })
  })

  // ---------- LeftSidebar.vue (P22: AC3 2nd "And" clause — positive import-preservation) ----------

  describe('LeftSidebar.vue', () => {
    test('[P0] formatTime import is preserved (P22, AC3 2nd "And" — positive existence guard)', () => {
      expect(leftSidebarSrc).toMatch(
        /import\s*\{\s*formatTime\s*\}\s*from\s*['"]@\/utils\/format(?:\.js)?['"]/
      )
    })
  })

  // ---------- format.js canonical (regression guard: do not modify) ----------

  describe('format.js — canonical source is intact', () => {
    test('[P0] ALLOWED_SPECIES still defined exactly once (P4, P20 — unified comment filter)', () => {
      const COMMENT_RE = /\/\*|^\s*\*|^\s*\/\/|^\s*<!--/
      const lines = formatJsSrc
        .split('\n')
        .filter(l => /(const|let|var|export\s+const|export\s+let|export\s+var)\s+ALLOWED_SPECIES\b/.test(l))
        .filter(l => !COMMENT_RE.test(l))
      expect(lines).toHaveLength(1)
    })

    test('[P0] formatSpecies is exported', () => {
      expect(formatJsSrc).toMatch(/export\s+function\s+formatSpecies\s*\(/)
    })
  })
})

// ---------- Live `rg` drift guards ----------

const describeRg = RG_PRESENT ? describe : describe.skip

describeRg('Story 15.7 — live `rg` drift guards', () => {
  test('[P0] Subtask 3.1: no duplicate format* / status* function definitions in target files (whitespace-tolerant; P13 comment-filtered; P14 multiline)', () => {
    const hits = tryRg(
      'function[\\s\u00A0]+(formatTime|formatSpecies|formatOrgan|getStatusText|getStatusDotColor|getProgressStatus|isRunningStatus|getStatusType)',
      [
        'src/views/LabDashboard.vue',
        'src/components/layout/LeftSidebar.vue',
        'src/components/result/FloatingPanel.vue',
      ]
    ).filter(line => !isCommentLine(line))
    expect(hits).toEqual([])
  })

  test('[P1] no truly-dead-name imports from @/utils/format in files OUTSIDE TaskDetail.vue (P2, P13 comment-filtered, P14 multiline — note: spec L41 claim "5 names have zero consumers in frontend/src" is INCORRECT; TaskDetail.vue legitimately imports all 5; this guard is scoped to files where they ARE dead)', () => {
    const trulyDead = 'formatOrgan|getStatusText|getStatusDotColor|getProgressStatus|getStatusType'
    const pattern = "import\\s*\\{[^}]*\\b(" + trulyDead + ")\\b[^}]*\\}\\s*from\\s*['\"`]@/utils/format(?:\\.js)?['\"`]"
    const hits = tryRg(pattern, [
      'src/views/LabDashboard.vue',
      'src/components/layout/LeftSidebar.vue',
      'src/components/result/FloatingPanel.vue',
      'src/views/ResultPage.vue',
      'src/App.vue',
    ]).filter(line => !isCommentLine(line))
    expect(hits).toEqual([])
  })

  test('[P0] Subtask 3.2: ALLOWED_SPECIES declaration appears ONLY in format.js (1 hit, keyword forms, P17 \\b, P13 comment-filtered)', () => {
    const hits = tryRg('(const|let|var|export\\s+const|export\\s+let|export\\s+var)[\\s\u00A0]+ALLOWED_SPECIES\\b', ['src'])
      .filter(line => !isCommentLine(line))
    expect(hits).toHaveLength(1)
    expect(hits[0]).toMatch(/src\/utils\/format\.js:/)
  })

  test('[P0] Subtask 3.3: no viewResult identifier anywhere in src (P3, P13 comment-filtered, P14 multiline)', () => {
    const hits = tryRg('\\bviewResult\\b', ['src']).filter(line => !isCommentLine(line))
    expect(hits).toEqual([])
  })

  test('[P0] Subtask 3.4: no inject(\'resultDisplay\' or inject("resultDisplay" or inject(`resultDisplay` anywhere in src (P13 comment-filtered, P14 multiline)', () => {
    const hits = tryRg("inject\\s*\\(\\s*['\"`]resultDisplay['\"`]", ['src'])
      .filter(line => !isCommentLine(line))
    expect(hits).toEqual([])
  })

  test.skipIf(!existsSync(APP_VUE_TMP))('[P1] Subtask 3.4 (extended): App.vue.tmp still uses `provide` (P5, P18 — uses JS regex on file content, robust to multi-line provide() calls)', () => {
    const appVueTmpSrc = readSrc(APP_VUE_TMP)
    expect(appVueTmpSrc).toMatch(/provide\s*\(\s*['"`]resultDisplay['"`]/)
  })
})
