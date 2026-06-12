/**
 * Story 16.1 follow-up — EvidenceTable 真实组件初始 prop 同步测试
 *
 * Kip 反馈手动验证 Table 视图仍无效。深入调查发现:
 *   watch(() => props.evidenceData, ...) 没有 immediate: true,
 *   组件挂载时若 evidenceData prop 已存在,watcher 不触发,
 *   graphData 保持 null → 永远显示 "暂无证据表数据" 空态
 *
 * 之前的 mount 测试用 stub 掩盖了这个 bug。本测试用真实 EvidenceTable 组件验证。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock D3 (EvidenceTable 内部用 d3 渲染,这里只需避免 happy-dom 报错)
vi.mock('d3', () => ({
  select: vi.fn(() => ({
    selectAll: vi.fn(() => ({ remove: vi.fn() })),
    append: vi.fn(() => ({ attr: vi.fn(() => ({ attr: vi.fn(() => ({})) })) })),
    attr: vi.fn(() => ({ append: vi.fn(() => ({ attr: vi.fn(() => ({})) })) })),
  })),
  schemeCategory10: ['#1f77b4', '#ff7f0e', '#2ca02c'],
}))

async function mountEvidenceTable(props = {}) {
  const { mount } = await import('@vue/test-utils')
  const { default: ElementPlus } = await import('element-plus')
  const { default: EvidenceTable } = await import('@/components/result/EvidenceTable.vue')
  const { default: i18n } = await import('@/i18n')
  return mount(EvidenceTable, {
    props,
    global: {
      plugins: [ElementPlus, i18n],
      stubs: {
        'el-skeleton': true,
        'el-empty': true,
      },
    },
  })
}

const realEvidenceData = {
  nodes: [
    { id: 'homolo_AT1G01010', type: 'homolo', label: 'AT1G01010' },
    { id: 'celltype_Leaf', type: 'celltype', label: 'Leaf' },
  ],
  edges: [
    { source: 'homolo_AT1G01010', target: 'celltype_Leaf' },
  ],
}

describe('EvidenceTable.vue - Story 16.1 follow-up 真实组件初始 prop 同步', () => {

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('[P0] 挂载时 evidenceData prop 已存在 → graphData 立即同步 (修复前: 永远 null)', async () => {
    const wrapper = await mountEvidenceTable({
      taskId: 1,
      filterCluster: 'cluster_0',
      evidenceData: realEvidenceData,
    })

    // ★ 关键: 修复前,graphData.value 会是 null,即使 evidenceData prop 有数据
    // 修复后 (加 immediate: true),挂载时 watch 触发,graphData 立即同步
    expect(wrapper.vm.graphData).toBeDefined()
    expect(wrapper.vm.graphData).not.toBeNull()
    expect(wrapper.vm.graphData.nodes).toHaveLength(2)
    expect(wrapper.vm.graphData.edges).toHaveLength(1)
  })

  it('[P0] 挂载时 evidenceData prop 有数据 → hasData = true (显示 SVG 而非空态)', async () => {
    const wrapper = await mountEvidenceTable({
      taskId: 1,
      filterCluster: 'cluster_0',
      evidenceData: realEvidenceData,
    })

    expect(wrapper.vm.hasData).toBe(true)

    // 模板不应渲染 evidence-empty 空态
    const emptyState = wrapper.find('[data-testid="evidence-empty"]')
    expect(emptyState.exists()).toBe(false)
  })

  it('[P1] 挂载时 evidenceData = null → graphData 保持 null (不抛错)', async () => {
    const wrapper = await mountEvidenceTable({
      taskId: 1,
      filterCluster: 'cluster_0',
      evidenceData: null,
    })

    expect(wrapper.vm.graphData).toBeNull()
    // hasData 是 computed, JS 短路求值返回 null (falsy) 而非 false
    expect(wrapper.vm.hasData).toBeFalsy()

    // 空态应显示
    const emptyState = wrapper.find('[data-testid="evidence-empty"]')
    expect(emptyState.exists()).toBe(true)
  })

  it('[P1] evidenceData prop 从 null 变有数据 → graphData 同步更新', async () => {
    const wrapper = await mountEvidenceTable({
      taskId: 1,
      filterCluster: 'cluster_0',
      evidenceData: null,
    })

    expect(wrapper.vm.graphData).toBeNull()

    // prop 变化
    await wrapper.setProps({ evidenceData: realEvidenceData })
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.graphData).toEqual(realEvidenceData)
    expect(wrapper.vm.hasData).toBe(true)
  })

  it('[P1] evidenceData prop 变化时 nodes 为空数组 → hasData = false (空态)', async () => {
    const wrapper = await mountEvidenceTable({
      taskId: 1,
      filterCluster: 'cluster_0',
      evidenceData: { nodes: [], edges: [] },
    })

    // 等待 immediate watch 同步
    await wrapper.vm.$nextTick()
    await new Promise(r => setTimeout(r, 0))

    expect(wrapper.vm.hasData).toBe(false)
  })

  it('[P2] 挂载时 taskId prop 触发 immediate cleanup (不应干扰 evidenceData 同步)', async () => {
    const wrapper = await mountEvidenceTable({
      taskId: 1,
      filterCluster: 'cluster_0',
      evidenceData: realEvidenceData,
    })

    // taskId watcher (immediate) 在 evidenceData watcher (immediate) 之前触发
    // → 先 cleanup (graphData = null) → 再 evidenceData 同步 (graphData = data)
    // 最终 graphData 应该是 data
    expect(wrapper.vm.graphData).toEqual(realEvidenceData)
  })
})
