/**
 * 节点展示公共模块 — Unit Tests (spec-node-display-unify)
 *
 * 覆盖 graph 与 table 共用的纯函数：getNodeColor / getNodeRadius / nodeTooltipHtml /
 * TYPE_LABEL。createNodeTooltip 依赖 d3 DOM，仅做存在性 / 不抛错的轻量校验。
 */
import { describe, test, expect } from 'vitest'
import {
  NODE_COLORS,
  TYPE_LABEL,
  getNodeColor,
  getNodeRadius,
  nodeTooltipHtml,
  createNodeTooltip,
} from '@/utils/node-display.js'

describe('getNodeColor', () => {
  test('[P0] 按类型取色', () => {
    expect(getNodeColor('gene')).toBe(NODE_COLORS.gene)
    expect(getNodeColor('homolo')).toBe(NODE_COLORS.homolo)
    expect(getNodeColor('celltype')).toBe(NODE_COLORS.celltype)
  })
  test('[P1] 未知类型 → fallback', () => {
    expect(getNodeColor('weird', '#000')).toBe('#000')
  })
})

describe('getNodeRadius', () => {
  test('[P0] 有 weight → clamp(weight*30, 5, 20)', () => {
    expect(getNodeRadius({ weight: 0.5 })).toBe(15) // 0.5*30=15
    expect(getNodeRadius({ weight: 2 })).toBe(20)   // 60→clamp 20
    expect(getNodeRadius({ weight: 0.01 })).toBe(5) // 0.3→clamp 5
  })
  test('[P0] 无 weight → 固定值（table 用 20）', () => {
    expect(getNodeRadius({}, { fixed: 20 })).toBe(20)
    expect(getNodeRadius({ label: 'x' }, { fixed: 20 })).toBe(20)
    expect(getNodeRadius(null, { fixed: 20 })).toBe(20)
  })
  test('[P1] 默认 fixed=20', () => {
    expect(getNodeRadius({})).toBe(20)
  })
})

describe('nodeTooltipHtml — 统一格式', () => {
  test('[P0] graph 风格：含 weight + 带权重的 related', () => {
    const html = nodeTooltipHtml({
      name: 'CD3D', type: 'gene', weight: 0.875,
      related: [{ label: 'homolo_1', weight: 0.4 }],
    })
    expect(html).toContain('<strong>CD3D</strong>')
    expect(html).toContain('类型: 基因')
    expect(html).toContain('权重: 0.875')
    expect(html).toContain('相连(1): homolo_1: 0.400')
  })

  test('[P0] table 风格：无 weight、related 无权重', () => {
    const html = nodeTooltipHtml({
      label: 'Leaf', type: 'celltype',
      related: [{ label: 'hmA' }, { label: 'hmB' }],
    })
    expect(html).toContain('<strong>Leaf</strong>')
    expect(html).toContain('类型: 细胞类型')
    expect(html).not.toContain('权重')
    expect(html).toContain('相连(2): hmA、hmB')
  })

  test('[P0] 相连>8 → 截断并提示剩余数', () => {
    const related = Array.from({ length: 11 }, (_, i) => ({ label: `n${i}` }))
    const html = nodeTooltipHtml({ label: 'x', type: 'homolo', related })
    expect(html).toContain('相连(11):')
    expect(html).toContain('…(+3)') // 显示 8，剩 3
  })

  test('[P1] 无相连 → 提示', () => {
    expect(nodeTooltipHtml({ label: 'x', type: 'gene', related: [] })).toContain('无相连节点')
  })

  test('[P1] label 优先于 name；缺类型不抛错', () => {
    const html = nodeTooltipHtml({ label: 'L', name: 'N', type: undefined })
    expect(html).toContain('<strong>L</strong>')
    expect(html).toContain('类型: —')
  })

  test('[P1] 空入参不抛错', () => {
    expect(() => nodeTooltipHtml()).not.toThrow()
  })

  test('[P1] 名称含 HTML 特殊字符 → 转义（防破版/注入）', () => {
    const html = nodeTooltipHtml({ label: 'a<b>&c', type: 'gene', related: [{ label: 'x<y' }] })
    expect(html).toContain('a&lt;b&gt;&amp;c')
    expect(html).toContain('x&lt;y')
    expect(html).not.toContain('<b>') // 原始标签未被注入
  })
})

describe('createNodeTooltip — 控制器', () => {
  test('[P1] show/move/hide/remove 均不抛错', () => {
    const tip = createNodeTooltip()
    const ev = { pageX: 100, pageY: 50 }
    expect(() => tip.show(ev, '<b>hi</b>')).not.toThrow()
    expect(() => tip.move({ pageX: 110, pageY: 60 })).not.toThrow()
    expect(() => tip.hide()).not.toThrow()
    expect(() => tip.remove()).not.toThrow()
    // remove 后再 hide 不抛错
    expect(() => tip.hide()).not.toThrow()
  })
})
