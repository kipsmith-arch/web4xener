import { describe, test, expect, beforeAll } from 'vitest'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = resolve(__dirname, '../..')
const FLOATING_PANEL = resolve(FRONTEND_DIR, 'src/components/result/FloatingPanel.vue')
const RESULT_PAGE = resolve(FRONTEND_DIR, 'src/views/ResultPage.vue')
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

describe('Task 1: FloatingPanel 拖拽语义 (AC1)', () => {
  let fpScript
  beforeAll(() => { fpScript = scriptBlock(readSrc(FLOATING_PANEL)) })

  test('1.1 panelX 已被重命名为 panelRightOffset (距右边缘距离)', () => {
    expect(fpScript).not.toMatch(/\bpanelX\b/)
    expect(fpScript).toMatch(/const\s+panelRightOffset\s*=\s*ref\(/)
  })

  test('1.2 panelStyle computed 保持 right: panelRightOffset 不变', () => {
    expect(fpScript).toMatch(/right:\s*`\$\{panelRightOffset\.value\}px`/)
  })

  test('1.3 onDrag 公式: panelRightOffset = Math.max(0, dragStartRightOffset - deltaX)', () => {
    expect(fpScript).toMatch(
      /panelRightOffset\.value\s*=\s*Math\.max\(\s*0\s*,\s*dragStartRightOffset\.value\s*-\s*deltaX\s*\)/
    )
    expect(fpScript).toMatch(/dragStartRightOffset\b/)
    expect(fpScript).not.toMatch(/\bdragPanelStartX\b/)
  })

  test('1.4 isCollapsed 守卫已移除: 收起后仍可拖拽移位', () => {
    expect(fpScript).not.toMatch(/if\s*\(\s*isCollapsed\.value\s*\)\s*return/)
  })
})

describe('Task 2: FloatingPanel 权重 API + 模板字段 (AC2)', () => {
  let fpScript, fpTemplate
  beforeAll(() => {
    fpScript = scriptBlock(readSrc(FLOATING_PANEL))
    fpTemplate = templateBlock(readSrc(FLOATING_PANEL))
  })

  test('2.1 FloatingPanel.vue 从 @/api/results 导入 getCelltypeWeight', () => {
    expect(fpScript).toMatch(
      /import\s*\{[^}]*\bgetCelltypeWeight\b[^}]*\}\s*from\s*['"]@\/api\/results(?:\.js)?['"]/
    )
  })

  test('2.2 fetchWeights 内部调 getCelltypeWeight(taskId, cluster), 不裸调 apiClient 写死错误路径', () => {
    // 错误路径应消失
    expect(fpScript).not.toMatch(/\/api\/tasks\/\$\{props\.taskId\}\/result\/weights['"`]/)
    // 正确调用应出现
    expect(fpScript).toMatch(/getCelltypeWeight\(\s*props\.taskId\s*,\s*props\.selectedCluster\s*\)/)
  })

  test('2.3 排序键为 init_weight (非 weight), 并对未定义值有兜底', () => {
    expect(fpScript).toMatch(
      /\(\s*b\.init_weight\s*\|\|\s*0\s*\)\s*-\s*\(\s*a\.init_weight\s*\|\|\s*0\s*\)/
    )
    expect(fpScript).not.toMatch(/\bb\.weight\b/)
  })

  test('2.4 props 增加 selectedCluster: [String, Number], default null', () => {
    expect(fpScript).toMatch(
      /selectedCluster\s*:\s*\{\s*type\s*:\s*\[String\s*,\s*Number\][\s\S]*?default\s*:\s*null\s*,?[\s\S]*?\}/
    )
  })

  test('2.5 fetchWeights 顶部守卫: taskId 或 selectedCluster 缺失时直接返回', () => {
    expect(fpScript).toMatch(
      /function\s+fetchWeights\s*\(\s*\)\s*\{[\s\S]*?if\s*\(\s*!props\.taskId\s*\|\|\s*!props\.selectedCluster\s*\)\s*return/
    )
  })

  test('2.6 watch 监听 weightsOpen + subclusterOpen + selectedCluster 三源, 触发时清空 weightsData + weightsError', () => {
    expect(fpScript).toMatch(
      /watch\(\s*\[\s*weightsOpen\s*,\s*subclusterOpen\s*,\s*\(\s*\)\s*=>\s*props\.selectedCluster\s*\][\s\S]*?weightsData\.value\s*=\s*\[\][\s\S]*?weightsError\.value\s*=\s*null/
    )
  })

  test('2.7 el-table-column prop="init_weight" (非 prop="weight")', () => {
    expect(fpTemplate).toMatch(/<el-table-column[^>]*\bprop=["']init_weight["']/)
    expect(fpTemplate).not.toMatch(/<el-table-column[^>]*\bprop=["']weight["']/)
  })

  test('2.8 #default 插槽读 rowData?.init_weight?.toFixed(4) (非 rowData?.weight)', () => {
    expect(fpTemplate).toMatch(/rowData\?\.init_weight\?\.toFixed\(4\)/)
    expect(fpTemplate).not.toMatch(/rowData\?\.weight\?\.toFixed/)
  })
})

describe('Task 2 联动: ResultPage 传 selectedCluster 给 FloatingPanel (AC2)', () => {
  let rpTemplate
  beforeAll(() => { rpTemplate = templateBlock(readSrc(RESULT_PAGE)) })

  test('2.9 <FloatingPanel> 标签含 :selected-cluster="selectedCluster" 绑定', () => {
    expect(rpTemplate).toMatch(/<FloatingPanel[\s\S]*?:selected-cluster=["']selectedCluster["']/)
  })
})

describe('Task 3: Table 视图数据流 (AC3)', () => {
  let rpScript
  beforeAll(() => { rpScript = scriptBlock(readSrc(RESULT_PAGE)) })

  // Story 16.1 修复 #2: 改用 getGeneGraph + XML 解析 (见 spec 变更记录)
  // 旧检查: apiClient.get(`/result/gene-graph`, { params: { cluster } })
  // 新检查: getGeneGraph(taskId, selectedCluster) + parseGeneGraphXml(xml)
  test('3.1 fetchViewData 调 getGeneGraph(taskId, selectedCluster) 拿 XML', () => {
    expect(rpScript).toMatch(
      /getGeneGraph\(\s*props\.taskId\s*,\s*selectedCluster\.value\s*\)/
    )
  })

  test('3.1b evidenceData 由 parseGeneGraphXml(xml) 解析 (XML → JSON for EvidenceTable)', () => {
    expect(rpScript).toMatch(
      /evidenceData\.value\s*=\s*parseGeneGraphXml\s*\(/
    )
  })

  test('3.1c imports 含 parseGeneGraphXml (从 @/utils/parse-gene-graph-xml)', () => {
    expect(rpScript).toMatch(
      /import\s*\{\s*parseGeneGraphXml\s*\}\s*from\s*['"]@\/utils\/parse-gene-graph-xml/
    )
  })

  test('3.2a ResultPage watch [taskId] 触发 loadPageData (整页重载)', () => {
    // Solution B 拆 watch 后,taskId 单源触发整页重载 (含 v-loading 闪烁)
    // 注: 50-80 字符容差,允许中间有守卫/注释
    expect(rpScript).toMatch(
      /watch\(\s*\(\s*\)\s*=>\s*props\.taskId\s*[\s\S]{0,80}?loadPageData\(\)/
    )
  })

  test('3.2b ResultPage watch [selectedCluster] 触发 fetchViewData (静默重拉)', () => {
    // Solution B 拆 watch 后,selectedCluster 单源触发 fetchViewData (无 loading 闪烁)
    // 注: 600 字符容差,允许中间有 if (newCluster === oldCluster) + if (!newCluster) 清空守卫
    expect(rpScript).toMatch(
      /watch\(\s*\(\s*\)\s*=>\s*selectedCluster\.value\s*[\s\S]{0,600}?fetchViewData\(\)/
    )
  })
})

// Story 16.1 follow-up: 解析器 namespace 兼容性守卫
// Kip 反馈手动验证 Table 视图仍无效。根因: GEXF 默认 namespace
// (`xmlns="http://www.gexf.net/1.2draft"`) 使 querySelectorAll('node') 在真实浏览器失效。
// happy-dom 测试环境宽松掩盖此问题。修复: 改用 getElementsByTagName (DOM Level 1, 按 local name 匹配)
describe('Task 3 follow-up: XML 解析器 namespace 兼容 (P0 regression guard)', () => {
  const PARSER_FILE = resolve(FRONTEND_DIR, 'src/utils/parse-gene-graph-xml.js')
  let parserSrc
  beforeAll(() => { parserSrc = readSrc(PARSER_FILE) })

  test('3.3 解析器用 getElementsByTagName, 不用 querySelectorAll (避免 namespace bug)', () => {
    // 旧实现: xmlDoc.querySelectorAll('node') / xmlDoc.querySelectorAll('edge')
    // 新实现: xmlDoc.getElementsByTagName('node') / getElementsByTagName('edge')
    // 在真实浏览器,GEXF 默认 namespace 会让 querySelectorAll 返回 0
    expect(parserSrc).toMatch(/getElementsByTagName\(['"]node['"]\)/)
    expect(parserSrc).toMatch(/getElementsByTagName\(['"]edge['"]\)/)
    // 不应再用 querySelectorAll 找 node/edge
    expect(parserSrc).not.toMatch(/querySelectorAll\(['"]node['"]\)/)
    expect(parserSrc).not.toMatch(/querySelectorAll\(['"]edge['"]\)/)
  })

  test('3.4 根元素用 documentElement.localName 判断 (不用 querySelector)', () => {
    // querySelector('gexf') 在真实浏览器 XML 文档中也受 namespace 影响
    expect(parserSrc).toMatch(/documentElement[\s\S]*?localName/)
    expect(parserSrc).not.toMatch(/querySelector\(['"]gexf['"]\)/)
  })

  test('3.5 parsererror 检查用 getElementsByTagName (不用 querySelectorAll)', () => {
    expect(parserSrc).toMatch(/getElementsByTagName\(['"]parsererror['"]\)/)
  })
})

describe('Task 4: Sprint Status 真相 (AC4)', () => {
  let src
  beforeAll(() => { src = readSrc(SPRINT_STATUS) })

  test('4.1 epic-14 不为 done', () => {
    expect(src).not.toMatch(/^  epic-14:\s*done\b/m)
  })

  test('4.2 14-7-evidence-table-模式 不为 done', () => {
    expect(src).not.toMatch(/^  14-7-evidence-table-模式:\s*done\b/m)
  })

  test('4.3 14-8-可隐藏侧边悬浮窗 不为 done', () => {
    expect(src).not.toMatch(/^  14-8-可隐藏侧边悬浮窗:\s*done\b/m)
  })

  test('4.4 epic-16 已创建且 in-progress', () => {
    expect(src).toMatch(/^  epic-16:\s*in-progress\b/m)
  })

  test('4.5 16-1-epic14-results-page-bugfix 已创建 (current status: review)', () => {
    // Story 16.1 dev work complete, status set to review on 2026-06-10.
    // The test guards against this entry being removed entirely.
    expect(src).toMatch(/^  16-1-epic14-results-page-bugfix:\s*\S+/m)
  })

  test('4.6 last_updated 顶部注释为 2026-06-16 (AC4)', () => {
    // File-level last_updated lives in the comment block at the top of the file.
    // The active `last_updated:` on line 196 belongs to Epic 12 (nested), not the file-level marker.
    // The spec-required value is in a comment; guard against drift.
    expect(src).toMatch(/^#\s*last_updated:\s*2026-06-16\b/m)
  })
})

describe('Task 3b: Graph 视图 wire-in (AC3b)', () => {
  let rpScript, rpTemplate
  beforeAll(() => {
    rpScript = scriptBlock(readSrc(RESULT_PAGE))
    rpTemplate = templateBlock(readSrc(RESULT_PAGE))
  })

  test('3b.1 ResultPage imports 含 GeneCelltypeGraph 和 getGeneGraph', () => {
    expect(rpScript).toMatch(
      /import\s+GeneCelltypeGraph\s+from\s+['"]@\/components\/GeneCelltypeGraph\.vue['"]/
    )
    expect(rpScript).toMatch(
      /import\s*\{[^}]*\bgetGeneGraph\b[^}]*\}\s*from\s*['"]@\/api\/results(?:\.js)?['"]/
    )
  })

  test('3b.2 ResultPage 顶层声明 geneGraphXml ref (与 evidenceData 同级)', () => {
    expect(rpScript).toMatch(/const\s+geneGraphXml\s*=\s*ref\(\s*['"]['"]?\s*\)/)
  })

  test('3b.3 fetchViewData 内调 getGeneGraph(taskId, selectedCluster) 且有 selectedCluster 守卫', () => {
    expect(rpScript).toMatch(/getGeneGraph\(\s*props\.taskId\s*,\s*selectedCluster\.value\s*\)/)
    expect(rpScript).toMatch(/if\s*\(\s*!selectedCluster\.value\s*\)\s*return/)
  })

  test('3b.4 graph 分支使用 <GeneCelltypeGraph :data="geneGraphXml" /> (非 el-empty 占位)', () => {
    expect(rpTemplate).toMatch(/<GeneCelltypeGraph\b[^>]*:data=["']geneGraphXml["']/)
    // 旧的 el-empty 占位应消失
    expect(rpTemplate).not.toMatch(/关系图视图将在后续迭代中实现/)
  })
})

describeRg('Story 16.1 — live rg drift guards (regression safety net)', () => {
  test('5.R1 FloatingPanel.vue 不含孤立 panelX 标识 (P11 multiline)', () => {
    const hits = tryRg('\\bpanelX\\b', ['src/components/result/FloatingPanel.vue'])
      .filter(l => !isCommentLine(l))
    expect(hits).toEqual([])
  })

  test('5.R2 FloatingPanel.vue 不裸调 result/weights 端点', () => {
    const hits = tryRg('/result/weights[`"]', ['src/components/result/FloatingPanel.vue'])
    expect(hits).toEqual([])
  })

  test('5.R3 FloatingPanel.vue 排序键全部用 init_weight, 不含 b.weight', () => {
    const hits = tryRg('\\bb\\.weight\\b', ['src/components/result/FloatingPanel.vue'])
      .filter(l => !isCommentLine(l))
    expect(hits).toEqual([])
  })

  test('5.R4 ResultPage.vue gene-graph 调用必带 cluster 参数', () => {
    const hits = tryRg('/result/gene-graph', ['src/views/ResultPage.vue'])
    // 至少一处出现, 且该处上下文应含 cluster
    expect(hits.length).toBeGreaterThanOrEqual(1)
    for (const h of hits) {
      const block = readSrc(RESULT_PAGE)
      // 简单上下文检查: gene-graph 字符串前后 200 字符内含 cluster
      const idx = block.indexOf('/result/gene-graph')
      const ctx = block.slice(Math.max(0, idx - 80), idx + 200)
      expect(ctx).toMatch(/cluster\s*:/)
    }
  })

  test('5.R5 ResultPage.vue graph 分支使用 <GeneCelltypeGraph> 标签', () => {
    const hits = tryRg('<GeneCelltypeGraph', ['src/views/ResultPage.vue'])
    expect(hits.length).toBeGreaterThanOrEqual(1)
  })

  test('5.R6 ResultPage.vue 不含 关系图视图将在后续迭代中实现 占位字符串', () => {
    const hits = tryRg('关系图视图将在后续迭代中实现', ['src'])
    expect(hits).toEqual([])
  })
})
