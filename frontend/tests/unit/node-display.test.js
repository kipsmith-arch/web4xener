/**
 * Node display module — Unit Tests (spec-node-display-unify)
 *
 * Covers the pure helpers shared by graph + table views: getNodeColor /
 * getNodeRadius / nodeTooltipHtml / getTypeLabel. createNodeTooltip
 * depends on a d3-managed DOM node; we only assert it doesn't throw.
 *
 * Spec 1C: typeLabel + tooltip text now read from i18n. Tests rely on
 * the default en-US locale (deterministic; no localStorage seed).
 */
import { describe, test, expect } from 'vitest'
import {
  NODE_COLORS,
  getNodeColor,
  getNodeRadius,
  getTypeLabel,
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

describe('getTypeLabel', () => {
  test('[P0] 按类型取本地化名（en-US 默认）', () => {
    expect(getTypeLabel('gene')).toBe('Gene')
    expect(getTypeLabel('homolo')).toBe('Homolo')
    expect(getTypeLabel('celltype')).toBe('Cell Type')
  })
  test('[P1] 未知类型 → 原始串', () => {
    expect(getTypeLabel('weird')).toBe('weird')
  })
})

describe('nodeTooltipHtml — unified format', () => {
  test('[P0] graph style: with weight + related with weight', () => {
    const html = nodeTooltipHtml({
      name: 'CD3D', type: 'gene', weight: 0.875,
      related: [{ label: 'homolo_1', weight: 0.4 }],
    })
    expect(html).toContain('<strong>CD3D</strong>')
    expect(html).toContain('Type: Gene')
    expect(html).toContain('Weight: 0.875')
    expect(html).toContain('Related(1): homolo_1: 0.400')
  })

  test('[P0] table style: no weight, related without weight', () => {
    const html = nodeTooltipHtml({
      label: 'Leaf', type: 'celltype',
      related: [{ label: 'hmA' }, { label: 'hmB' }],
    })
    expect(html).toContain('<strong>Leaf</strong>')
    expect(html).toContain('Type: Cell Type')
    expect(html).not.toContain('Weight')
    expect(html).toContain('Related(2): hmA, hmB')
  })

  test('[P0] related>8 → truncate and show remaining count', () => {
    const related = Array.from({ length: 11 }, (_, i) => ({ label: `n${i}` }))
    const html = nodeTooltipHtml({ label: 'x', type: 'homolo', related })
    expect(html).toContain('Related(11):')
    expect(html).toContain('…(+3)') // shows 8, 3 remaining
  })

  test('[P1] no related → shows empty hint', () => {
    expect(nodeTooltipHtml({ label: 'x', type: 'gene', related: [] })).toContain('No related nodes')
  })

  test('[P1] label takes precedence over name; missing type does not throw', () => {
    const html = nodeTooltipHtml({ label: 'L', name: 'N', type: undefined })
    expect(html).toContain('<strong>L</strong>')
    expect(html).toContain('Type: —')
  })

  test('[P1] empty args does not throw', () => {
    expect(() => nodeTooltipHtml()).not.toThrow()
  })

  test('[P1] name contains HTML special chars → escaped (layout + injection guard)', () => {
    const html = nodeTooltipHtml({ label: 'a<b>&c', type: 'gene', related: [{ label: 'x<y' }] })
    expect(html).toContain('a&lt;b&gt;&amp;c')
    expect(html).toContain('x&lt;y')
    expect(html).not.toContain('<b>') // raw tag not injected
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
