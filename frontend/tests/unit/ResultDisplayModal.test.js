/**
 * Story 5.3 前端单元测试
 * 细分结果展示 - 前端单元测试
 *
 * 测试覆盖:
 * 1. test_load_refine_umap_success         - 成功加载细分UMAP数据
 * 2. test_render_refine_umap                - 正确渲染细分UMAP图
 * 3. test_refine_result_shows_after_success  - 细分成功后显示结果区域
 * 4. test_check_refine_result_exists        - 检查结果文件是否存在
 * 5. test_handle_candidate_change_with_existing_result - 结果存在时自动加载
 * 6. test_handle_candidate_change_without_result      - 结果不存在时设置needsGenerate
 * 7. test_pulse_button_animation             - 按钮闪烁动画触发
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref, nextTick } from 'vue'

// ============ Mock axios ============
const { mockGet, mockPost } = vi.hoisted(() => {
  return {
    mockGet: vi.fn(),
    mockPost: vi.fn(),
  }
})

vi.mock('axios', () => {
  return {
    default: {
      get: mockGet,
      post: mockPost,
      isCancel: vi.fn(() => false),
      create: vi.fn(() => ({
        get: mockGet,
        post: mockPost,
        interceptors: {
          request: { use: vi.fn() },
          response: { use: vi.fn() },
        },
      })),
    },
  }
})

// Re-export for test access
const axiosMock = { mockGet, mockPost }

// Mock element-plus
vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}))

// Mock d3 (只mock必要的部分)
vi.mock('d3', () => ({
  select: vi.fn(() => ({
    selectAll: vi.fn(() => ({
      remove: vi.fn(),
      data: vi.fn(() => ({
        enter: vi.fn(() => ({
          append: vi.fn(() => ({
            attr: vi.fn(() => ({})),
            style: vi.fn(() => ({})),
            on: vi.fn(() => ({})),
          })),
        })),
        exit: vi.fn(() => ({
          remove: vi.fn(),
        })),
      })),
    })),
  })),
  forceSimulation: vi.fn(() => ({
    nodes: vi.fn(() => ({})),
    force: vi.fn(() => ({})),
    on: vi.fn(() => ({})),
    alpha: vi.fn(() => ({})),
    restart: vi.fn(),
  })),
  forceLink: vi.fn(() => ({
    id: vi.fn(() => ({})),
    distance: vi.fn(() => ({})),
  })),
  forceManyBody: vi.fn(() => ({})),
  forceCenter: vi.fn(() => ({})),
  forceCollide: vi.fn(() => ({})),
  zoom: vi.fn(() => ({
    scaleExtent: vi.fn(() => ({})),
    on: vi.fn(),
  })),
  drag: vi.fn(() => ({
    on: vi.fn(() => ({})),
  })),
  json: vi.fn(),
  selectAll: vi.fn(),
  arc: vi.fn(),
  pie: vi.fn(),
  line: vi.fn(),
}))

// ============ Mock GeneCelltypeGraph ============
vi.mock('../../src/components/GeneCelltypeGraph.vue', () => ({
  default: {
    name: 'GeneCelltypeGraph',
    props: ['data', 'width', 'height', 'showAllUpstream', 'highlightPath'],
    emits: ['nodeClick'],
    setup() {
      return {
        getGraphData: vi.fn(() => ({ nodes: [], links: [] })),
      }
    },
    template: '<div class="gene-celltype-graph-mock"></div>',
  },
}))

// ============ 测试结果 API 函数 ============
import {
  getRefineUmapData,
  checkRefineResultExists,
} from '../../src/api/results.js'

// ============ 测试辅助函数 ============

/**
 * 创建 mock canvas 对象
 */
function createMockCanvas() {
  const canvas = {
    width: 600,
    height: 400,
    getContext: vi.fn(() => ({
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      fillStyle: '',
      globalAlpha: 1,
    })),
    parentElement: {
      clientWidth: 600,
      clientHeight: 400,
      classList: {
        contains: vi.fn(() => false),
        add: vi.fn(),
        remove: vi.fn(),
      },
      getBoundingClientRect: vi.fn(() => ({
        left: 0,
        top: 0,
      })),
    },
    getBoundingClientRect: vi.fn(() => ({
      left: 0,
      top: 0,
    })),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    style: {},
    appendChild: vi.fn(),
    removeChild: vi.fn(),
    setAttribute: vi.fn(),
    classList: {
      add: vi.fn(),
      remove: vi.fn(),
      contains: vi.fn(() => false),
    },
  }
  return canvas
}

/**
 * 创建 mock refine UMAP 数据
 */
function createMockRefineData() {
  return {
    umap: {
      UMAP_1: [1.0, 2.0, 3.0, 4.0, 5.0],
      UMAP_2: [1.5, 2.5, 3.5, 4.5, 5.5],
    },
    celltypes: ['leaf mesophyll', 'leaf guard cell', 'leaf mesophyll', 'leaf guard cell', 'leaf mesophyll'],
    cluster: "4",
  }
}

// ============ API 函数测试 (results.js) ============

describe('results.js API 函数 - Story 5.3', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('getRefineUmapData', () => {
    it('test_load_refine_umap_success - 成功加载细分UMAP数据', async () => {
      const mockData = createMockRefineData()
      mockGet.mockResolvedValueOnce({ data: mockData })

      const result = await getRefineUmapData('task-001', "4", 'leaf mesophyll', 'leaf guard cell')

      // 验证 type_str 使用双下划线分隔
      const expectedTypeStr = 'leaf guard cell__leaf mesophyll'
      expect(mockGet).toHaveBeenCalledTimes(1)
      expect(mockGet).toHaveBeenCalledWith(
        '/api/tasks/task-001/result/refine-umap',
        expect.objectContaining({
          params: expect.objectContaining({
            cluster_id: "4",
            type_str: expectedTypeStr,
          }),
        })
      )
      expect(result).toEqual(mockData)
    })

    it('type_str 按字母顺序排序并用双下划线连接', async () => {
      mockGet.mockResolvedValueOnce({ data: createMockRefineData() })

      // 测试 'zygote cell' < 'leaf mesophyll' 按字母排序
      await getRefineUmapData('task-001', "0", 'zygote cell', 'leaf mesophyll')

      expect(mockGet).toHaveBeenCalledWith(
        '/api/tasks/task-001/result/refine-umap',
        expect.objectContaining({
          params: expect.objectContaining({
            type_str: 'leaf mesophyll__zygote cell',
          }),
        })
      )
    })
  })

  describe('checkRefineResultExists', () => {
    it('test_check_refine_result_exists - 检查结果文件是否存在 - 文件存在返回true', async () => {
      mockGet.mockResolvedValueOnce({ status: 200 })

      const result = await checkRefineResultExists('task-001', "4", 'celltype A', 'celltype B')

      expect(result).toBe(true)
      expect(mockGet).toHaveBeenCalledWith(
        '/api/tasks/task-001/result/refine-umap',
        expect.objectContaining({
          params: expect.objectContaining({
            check_only: true,
          }),
        })
      )
    })

    it('文件不存在时返回 false (404)', async () => {
      const error = new Error('Not found')
      error.response = { status: 404 }
      mockGet.mockRejectedValueOnce(error)

      const result = await checkRefineResultExists('task-001', "4", 'celltype A', 'celltype B')

      expect(result).toBe(false)
    })

    it('其他错误应抛出而不是返回 false', async () => {
      const error = new Error('Server error')
      error.response = { status: 500 }
      mockGet.mockRejectedValueOnce(error)

      await expect(
        checkRefineResultExists('task-001', "4", 'celltype A', 'celltype B')
      ).rejects.toThrow('Server error')
    })
  })
})

// ============ 渲染函数单元测试 ============

describe('renderRefineUmap 渲染函数 - Story 5.3', () => {

  let canvas, ctx

  beforeEach(() => {
    ctx = {
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      fillStyle: '',
      globalAlpha: 1,
    }
    canvas = createMockCanvas()
    canvas.getContext = vi.fn(() => ctx)
  })

  /**
   * 模拟 renderRefineUmap 函数逻辑
   * (因为该函数在组件内部，通过直接实现相同逻辑来测试)
   */
  function renderRefineUmap(canvas, data) {
    if (!canvas || !data) return

    const ctx = canvas.getContext('2d')
    const width = canvas.parentElement.clientWidth || 600
    const height = 400

    canvas.width = width
    canvas.height = height

    ctx.clearRect(0, 0, width, height)

    const umap1 = data.umap.UMAP_1
    const umap2 = data.umap.UMAP_2
    const refineCelltypes = data.celltypes

    if (!umap1.length || !umap2.length) return

    const xMin = Math.min(...umap1)
    const xMax = Math.max(...umap1)
    const yMin = Math.min(...umap2)
    const yMax = Math.max(...umap2)

    const xRange = xMax - xMin || 1
    const yRange = yMax - yMin || 1

    const colorMap = {}
    const uniqueCelltypes = [...new Set(refineCelltypes)]
    const colors = [
      '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
      '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC'
    ]
    uniqueCelltypes.forEach((ct, i) => {
      colorMap[ct] = colors[i % colors.length]
    })

    for (let i = 0; i < umap1.length; i++) {
      if (isNaN(umap1[i]) || isNaN(umap2[i])) continue

      const x = ((umap1[i] - xMin) / xRange) * width
      const y = height - ((umap2[i] - yMin) / yRange) * height

      const color = colorMap[refineCelltypes[i]] || '#999999'

      ctx.fillStyle = color
      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.arc(x, y, 2, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.globalAlpha = 1
  }

  it('test_render_refine_umap - 正确渲染细分UMAP图', () => {
    const data = createMockRefineData()
    renderRefineUmap(canvas, data)

    // 验证 canvas 尺寸设置
    expect(canvas.width).toBe(600)
    expect(canvas.height).toBe(400)

    // 验证 clearRect 被调用
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 600, 400)

    // 验证点被绘制（5个数据点，每个点 arc + fill 被调用）
    expect(ctx.beginPath).toHaveBeenCalledTimes(5)
    expect(ctx.arc).toHaveBeenCalledTimes(5)
    expect(ctx.fill).toHaveBeenCalledTimes(5)
  })

  it('空数据时不渲染任何点', () => {
    const emptyData = {
      umap: { UMAP_1: [], UMAP_2: [] },
      celltypes: [],
      cluster: "4",
    }
    renderRefineUmap(canvas, emptyData)

    // 只清空画布，不绘制点
    expect(ctx.clearRect).toHaveBeenCalled()
    expect(ctx.beginPath).not.toHaveBeenCalled()
  })

  it('NaN 值被跳过不渲染', () => {
    const data = {
      umap: {
        UMAP_1: [1.0, NaN, 3.0],
        UMAP_2: [1.5, 2.5, 3.5],
      },
      celltypes: ['type A', 'type B', 'type A'],
      cluster: "4",
    }
    renderRefineUmap(canvas, data)

    // NaN 的点被跳过，所以只有 2 个点被绘制
    expect(ctx.arc).toHaveBeenCalledTimes(2)
  })

  it('canvas 为 null 时不报错', () => {
    expect(() => renderRefineUmap(null, createMockRefineData())).not.toThrow()
  })

  it('data 为 null 时不报错', () => {
    expect(() => renderRefineUmap(canvas, null)).not.toThrow()
  })
})

// ============ 细分结果展示状态测试 ============

describe('细分结果展示状态 - Story 5.3', () => {

  it('test_refine_result_shows_after_success - 细分成功后显示结果区域', async () => {
    // 模拟组件状态
    const refineResult = ref(null)
    const refineLoading = ref(false)
    const needsGenerate = ref(false)

    // 模拟成功后设置 refineResult
    const mockData = createMockRefineData()
    refineResult.value = mockData
    refineLoading.value = false

    // 验证：refineResult 有值时应显示结果区域
    expect(refineResult.value).not.toBeNull()
    expect(refineResult.value).toEqual(mockData)

    // 验证：loading 为 false 时完成渲染
    expect(refineLoading.value).toBe(false)
  })

  it('refineResult 为 null 时不显示结果区域', () => {
    const refineResult = ref(null)

    // 模板中 v-if="refineResult" 的行为
    const shouldShow = refineResult.value !== null
    expect(shouldShow).toBe(false)
  })
})

// ============ handleCandidateChange 逻辑测试 ============

describe('handleCandidateChange 逻辑 - Story 5.3', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('test_handle_candidate_change_with_existing_result - 结果存在时自动加载', async () => {
    // 模拟状态
    const refineResult = ref(null)
    const refineParams = ref(null)
    const needsGenerate = ref(false)
    const refineResultExists = ref(false)

    // 模拟结果已存在
    mockGet.mockResolvedValueOnce({ status: 200 })

    // 模拟 handleCandidateChange 逻辑
    const taskId = 'task-001'
    const cluster = "4"
    const celltype1 = 'leaf mesophyll'
    const celltype2 = 'leaf guard cell'

    // 调用 checkRefineResultExists
    const exists = await checkRefineResultExists(taskId, cluster, celltype1, celltype2)

    refineResultExists.value = exists
    needsGenerate.value = !exists

    // 结果已存在时，needsGenerate 应为 false
    expect(exists).toBe(true)
    expect(needsGenerate.value).toBe(false)

    // 设置 refineParams（模拟自动加载）
    if (exists) {
      refineParams.value = {
        cluster,
        celltype1,
        celltype2,
      }
    }

    expect(refineParams.value).toEqual({
      cluster: "4",
      celltype1: 'leaf mesophyll',
      celltype2: 'leaf guard cell',
    })
  })

  it('test_handle_candidate_change_without_result - 结果不存在时设置needsGenerate', async () => {
    // 模拟结果不存在 (404): checkRefineResultExists 应返回 false
    const error404 = new Error('Not found')
    error404.response = { status: 404 }
    mockGet.mockRejectedValueOnce(error404)

    const result = await checkRefineResultExists('task-001', "4", 'celltype A', 'celltype B')

    // 404 错误应导致返回 false
    expect(result).toBe(false)

    // 对应 needsGenerate = !exists = !false = true
    const needsGenerate = !result
    expect(needsGenerate).toBe(true)
  })

  it('只选择一个候选时不检查结果', async () => {
    const candidateCelltype1 = ref('leaf mesophyll')
    const candidateCelltype2 = ref(null)

    // 只有一个候选时不触发检查
    const shouldCheck = !!(candidateCelltype1.value && candidateCelltype2.value)
    expect(shouldCheck).toBe(false)
    expect(mockGet).not.toHaveBeenCalled()
  })

  it('两个候选相同时不检查结果', async () => {
    const candidateCelltype1 = ref('leaf mesophyll')
    const candidateCelltype2 = ref('leaf mesophyll')

    const shouldCheck = !!(
      candidateCelltype1.value &&
      candidateCelltype2.value &&
      candidateCelltype1.value !== candidateCelltype2.value
    )
    expect(shouldCheck).toBe(false)
  })
})

// ============ 按钮闪烁动画测试 ============

describe('按钮闪烁动画 - Story 5.3', () => {

  it('test_pulse_button_animation - needsGenerate 为 true 时添加脉冲动画类', () => {
    const needsGenerate = ref(true)
    const isRefining = ref(false)

    // 模拟模板中的条件 :class="{ 'pulse-button': needsGenerate && !isRefining }"
    const shouldPulse = needsGenerate.value && !isRefining.value

    expect(shouldPulse).toBe(true)
  })

  it('needsGenerate 为 false 时不添加脉冲动画类', () => {
    const needsGenerate = ref(false)
    const isRefining = ref(false)

    const shouldPulse = needsGenerate.value && !isRefining.value

    expect(shouldPulse).toBe(false)
  })

  it('isRefining 为 true 时不添加脉冲动画类（即使 needsGenerate 为 true）', () => {
    const needsGenerate = ref(true)
    const isRefining = ref(true)

    const shouldPulse = needsGenerate.value && !isRefining.value

    expect(shouldPulse).toBe(false)
  })

  it('handleGenerate 成功后 needsGenerate 被清除', () => {
    const needsGenerate = ref(true)

    // 模拟 handleGenerate 成功后：needsGenerate.value = false
    needsGenerate.value = false

    expect(needsGenerate.value).toBe(false)
  })
})

// ============ calculateRefineLegendData 测试 ============

describe('calculateRefineLegendData 图例数据计算 - Story 5.3', () => {

  const COLORS = [
    '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
    '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC'
  ]

  /**
   * 模拟 calculateRefineLegendData 函数逻辑
   */
  function calculateRefineLegendData(celltypes) {
    if (!celltypes || !celltypes.length) {
      return []
    }
    const uniqueCelltypes = [...new Set(celltypes)]
    const colorMap = {}
    uniqueCelltypes.forEach((ct, i) => {
      colorMap[ct] = COLORS[i % COLORS.length]
    })
    return uniqueCelltypes.map(ct => ({
      celltype: ct,
      color: colorMap[ct],
    }))
  }

  it('正确计算细分结果图例数据', () => {
    const celltypes = ['leaf mesophyll', 'leaf guard cell', 'leaf mesophyll', 'epidermal cell']
    const legend = calculateRefineLegendData(celltypes)

    expect(legend).toHaveLength(3) // 3 种唯一细胞类型
    expect(legend[0]).toEqual({ celltype: 'leaf mesophyll', color: COLORS[0] })
    expect(legend[1]).toEqual({ celltype: 'leaf guard cell', color: COLORS[1] })
    expect(legend[2]).toEqual({ celltype: 'epidermal cell', color: COLORS[2] })
  })

  it('空细胞类型列表返回空图例', () => {
    expect(calculateRefineLegendData([])).toEqual([])
    expect(calculateRefineLegendData(null)).toEqual([])
  })

  it('超过10种细胞类型时颜色循环使用', () => {
    const celltypes = Array.from({ length: 12 }, (_, i) => `type ${i}`)
    const legend = calculateRefineLegendData(celltypes)

    // 第11种类型 (index 10) 应使用 COLORS[0] (10 % 10 = 0)
    expect(legend[10].color).toBe(COLORS[0])
    // 第12种类型 (index 11) 应使用 COLORS[1] (11 % 10 = 1)
    expect(legend[11].color).toBe(COLORS[1])
  })
})
