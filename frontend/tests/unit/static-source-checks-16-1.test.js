import { describe, test, expect, beforeAll } from 'vitest'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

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

  test('1.4 isCollapsed 守卫 (L350) 保持不变: 收起时不响应拖拽', () => {
    expect(fpScript).toMatch(/if\s*\(\s*isCollapsed\.value\s*\)\s*return/)
  })
})
