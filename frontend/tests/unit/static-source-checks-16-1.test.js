import { describe, test, expect, beforeAll } from 'vitest'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = resolve(__dirname, '../..')
const REPORT_STORE = resolve(FRONTEND_DIR, 'src/stores/report.js')
const SPRINT_STATUS = resolve(__dirname, '../../../_bmad-output/implementation-artifacts/sprint-status.yaml')

function readSrc(p) { return readFileSync(p, 'utf-8') }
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
    throw new Error('ripgrep (rg) not on PATH')
  }
  try {
    const out = execFileSync('rg', ['-nU', '--no-heading', pattern, ...globs], {
      cwd: FRONTEND_DIR,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return out.split('\n').filter(Boolean)
  } catch (err) {
    if (err.status === 1) return []
    throw err
  }
}

function isCommentLine(rgLine) {
  const code = rgLine.replace(/^[^:]+:\d+:/, '').trimStart()
  return code.startsWith('//') || code.startsWith('/*') || code.startsWith('*') || code.startsWith('-->') || code.startsWith('<!--')
}

const describeRg = RG_PRESENT ? describe : describe.skip

// 注: Task 1 (FloatingPanel 拖拽语义) 和 Task 2 (FloatingPanel 权重 API)
// 已在 Story 18.A3 中移除 (FloatingPanel.vue 已删除, 功能迁移至 Section 组件)

describe('Task 3: Table 视图数据流 (AC3) — 在 store 中实现 (Story 18.A1)', () => {
  let storeScript
  beforeAll(() => {
    storeScript = readSrc(REPORT_STORE)
  })

  // Story 16.1 修复 #2: 改用 getGeneGraph + XML 解析 (见 spec 变更记录)
  // Story 18.A1: 逻辑从 ResultPage.vue 迁移到 stores/report.js
  test('3.1 fetchViewData 调 getGeneGraph(taskId, selectedCluster) 拿 XML', () => {
    expect(storeScript).toMatch(
      /getGeneGraph\(\s*taskId\.value\s*,\s*selectedCluster\.value\s*\)/
    )
  })

  test('3.1b evidenceData 由 parseGeneGraphXml(xml) 解析 (XML → JSON for EvidenceTable)', () => {
    expect(storeScript).toMatch(
      /evidenceData\.value\s*=\s*parseGeneGraphXml\s*\(/
    )
  })

  test('3.1c imports 含 parseGeneGraphXml (从 @/utils/parse-gene-graph-xml)', () => {
    expect(storeScript).toMatch(
      /import\s*\{\s*parseGeneGraphXml\s*\}\s*from\s*['"]@\/utils\/parse-gene-graph-xml/
    )
  })

  test('3.2b Store watch selectedCluster 触发 fetchViewData (Story 18.A1)', () => {
    // Story 18.A1: selectedCluster watch 从 ResultPage 迁移到 stores/report.js
    expect(storeScript).toMatch(
      /watch\(\s*selectedCluster\s*,/
    )
  })
})

// Story 16.1 follow-up: 解析器 namespace 兼容性守卫
describe('Task 3 follow-up: XML 解析器 namespace 兼容 (P0 regression guard)', () => {
  const PARSER_FILE = resolve(FRONTEND_DIR, 'src/utils/parse-gene-graph-xml.js')
  let parserSrc
  beforeAll(() => { parserSrc = readSrc(PARSER_FILE) })

  test('3.3 解析器用 getElementsByTagName, 不用 querySelectorAll (避免 namespace bug)', () => {
    expect(parserSrc).toMatch(/getElementsByTagName\(['"]node['"]\)/)
    expect(parserSrc).toMatch(/getElementsByTagName\(['"]edge['"]\)/)
    expect(parserSrc).not.toMatch(/querySelectorAll\(['"]node['"]\)/)
    expect(parserSrc).not.toMatch(/querySelectorAll\(['"]edge['"]\)/)
  })

  test('3.4 根元素用 documentElement.localName 判断 (不用 querySelector)', () => {
    expect(parserSrc).toMatch(/documentElement[\s\S]*?localName/)
    expect(parserSrc).not.toMatch(/querySelector\(['"]gexf['"]\)/)
  })

  test('3.5 parsererror 检查用 getElementsByTagName (不用 querySelectorAll)', () => {
    expect(parserSrc).toMatch(/getElementsByTagName\(['"]parsererror['"]\)/)
  })
})

describe('Task 4: Sprint Status (AC4 — OBSOLETE, kept for epic-16/16-1 guards only)', () => {
  let src
  beforeAll(() => { src = readSrc(SPRINT_STATUS) })

  test('4.4 epic-16 已创建', () => {
    expect(src).toMatch(/^  epic-16:\s*\S+/m)
  })

  test('4.5 16-1-epic14-results-page-bugfix 已创建', () => {
    expect(src).toMatch(/^  16-1-epic14-results-page-bugfix:\s*\S+/m)
  })
})

describe('Task 3b: Graph 视图 wire-in (AC3b) — Story 18.A1 store patterns', () => {
  let storeScript
  beforeAll(() => {
    storeScript = readSrc(REPORT_STORE)
  })

  test('3b.1 Store imports 含 getGeneGraph', () => {
    expect(storeScript).toMatch(
      /import\s*\{[^}]*\bgetGeneGraph\b[^}]*\}\s*from\s*['"]@\/api\/results(?:\.js)?['"]/
    )
  })

  test('3b.2 Store 顶层声明 geneGraphXml ref (原在 ResultPage)', () => {
    expect(storeScript).toMatch(/const\s+geneGraphXml\s*=\s*ref\(\s*['"]['"]?\s*\)/)
  })

  test('3b.3 fetchViewData (store) 内调 getGeneGraph(taskId.value, selectedCluster.value)', () => {
    expect(storeScript).toMatch(/getGeneGraph\(\s*taskId\.value\s*,\s*selectedCluster\.value\s*\)/)
    expect(storeScript).toMatch(/if\s*\(\s*!selectedCluster\.value\s*\)\s*return/)
  })
})

describeRg('Story 16.1 — live rg drift guards (regression safety net)', () => {
  test('5.R4 Store fetchViewData 调 getGeneGraph (含 cluster 参数)', () => {
    const hits = tryRg('getGeneGraph', ['src/stores/report.js'])
    expect(hits.length).toBeGreaterThanOrEqual(1)
    const storeSrc = readSrc(REPORT_STORE)
    expect(storeSrc).toMatch(/getGeneGraph\(\s*taskId\.value\s*,\s*selectedCluster\.value\s*\)/)
  })

  test('5.R6 源码不含 关系图视图将在后续迭代中实现 占位字符串', () => {
    const hits = tryRg('关系图视图将在后续迭代中实现', ['src'])
    expect(hits).toEqual([])
  })
})
