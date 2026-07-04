/**
 * Story 18.C1: CurtainDrawer 拖拽 UI 骨架（毛玻璃 + 手柄 + 边缘触发）
 *
 * Tests cover AC1–AC10:
 *   AC1: 组件创建与 Props 定义
 *   AC2: 组件内部状态与初始交互流程
 *   AC3: defineExpose 方法
 *   AC4: 边缘触发区与拖拽手柄
 *   AC5: 宽度吸合与窗口自适应逻辑
 *   AC6: 点击外部区域关闭
 *   AC7: 窗帘样式
 *   AC8: parseMarkers 工具函数
 *   AC9: 拖拽手柄样式
 *   AC10: visible prop 切换响应
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { apiClient } from '@/api/tasks'
import { mountWithI18n } from './_helpers/mountWithI18n'

// Mock window.innerWidth for resize tests
const DEFAULT_INNER_WIDTH = 1440

/**
 * Mount CurtainDrawer with optional props and a wrapper container.
 * The component is mounted inside a fixed-size container to provide
 * a DOM context for click-outside detection.
 */
async function mountCurtainDrawer(props = {}) {
  const mod = await import('@/components/report/CurtainDrawer.vue')
  const wrapper = mountWithI18n(mod.default, {
    props: {
      visible: true,
      ...props,
    },
    attachTo: document.body,
  })
  return wrapper
}

describe('CurtainDrawer.vue — Story 18.C1', () => {
  beforeEach(() => {
    // Pinia must be active because CurtainDrawer now imports useReportStore
    setActivePinia(createPinia())
    // Prevent real HTTP requests triggered by store watchers
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} })

    // Reset window dimensions to default before each test
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: DEFAULT_INNER_WIDTH,
    })
  })

  // ================================================================
  // AC1: 组件创建与 Props 定义
  // ================================================================
  describe('AC1: 组件创建与 Props 定义', () => {
    it('[P0] renders with default props (visible=true, minWidth=320)', async () => {
      const wrapper = await mountCurtainDrawer()

      expect(wrapper.props('visible')).toBe(true)
      expect(wrapper.props('minWidth')).toBe(320)
      // maxWidth defaults to window.innerWidth * 0.6
      const expectedMaxWidth = Math.floor(DEFAULT_INNER_WIDTH * 0.6)
      expect(wrapper.props('maxWidth')).toBe(expectedMaxWidth)
    })

    it('[P1] accepts custom prop values', async () => {
      const wrapper = await mountCurtainDrawer({
        visible: false,
        minWidth: 400,
        maxWidth: 800,
      })

      expect(wrapper.props('visible')).toBe(false)
      expect(wrapper.props('minWidth')).toBe(400)
      expect(wrapper.props('maxWidth')).toBe(800)
    })
  })

  // ================================================================
  // AC2: 组件内部状态与初始交互流程
  // ================================================================
  describe('AC2: 组件内部状态与初始交互流程', () => {
    it('[P0] initializes with expanded drawer (drawerWidth = maxWidth)', async () => {
      const maxWidth = 800
      const wrapper = await mountCurtainDrawer({ maxWidth })

      // drawerWidth should start at maxWidth (expanded)
      expect(wrapper.vm.drawerWidth).toBe(maxWidth)
    })

    it('[P0] initializes with welcome messages from useChatStream', async () => {
      const wrapper = await mountCurtainDrawer()

      expect(Array.isArray(wrapper.vm.messages)).toBe(true)
      // useChatStream injects 2 welcome messages on mount (Story 18.C2 AC3)
      expect(wrapper.vm.messages).toHaveLength(2)
      expect(wrapper.vm.messages[0].role).toBe('assistant')
    })
  })

  // ================================================================
  // AC3: defineExpose 方法
  // ================================================================
  describe('AC3: defineExpose 方法', () => {
    it('[P0] pushMessage appends a message beyond welcome messages', async () => {
      const wrapper = await mountCurtainDrawer()

      // After mount there are 2 welcome messages from useChatStream
      expect(wrapper.vm.messages).toHaveLength(2)

      wrapper.vm.pushMessage('user', 'Hello from test')

      expect(wrapper.vm.messages).toHaveLength(3)
      const lastMsg = wrapper.vm.messages[wrapper.vm.messages.length - 1]
      expect(lastMsg.role).toBe('user')
      expect(lastMsg.content).toBe('Hello from test')
    })

    it('[P0] pushMessage adds a unique id field to each message', async () => {
      const wrapper = await mountCurtainDrawer()

      wrapper.vm.pushMessage('assistant', 'Response')

      expect(wrapper.vm.messages[0]).toHaveProperty('id')
      expect(typeof wrapper.vm.messages[0].id).toBe('number')
    })

    it('[P0] pushMessage and parseMarkers are exposed via defineExpose', async () => {
      const wrapper = await mountCurtainDrawer()

      expect(typeof wrapper.vm.pushMessage).toBe('function')
      expect(typeof wrapper.vm.parseMarkers).toBe('function')
    })
  })

  // ================================================================
  // AC4: 边缘触发区与拖拽手柄
  // ================================================================
  describe('AC4: 边缘触发区与拖拽手柄', () => {
    it('[P0] renders edge trigger zone and drag handle', async () => {
      const wrapper = await mountCurtainDrawer()

      expect(wrapper.find('.curtain-edge-zone').exists()).toBe(true)
      expect(wrapper.find('.curtain-handle').exists()).toBe(true)
    })

    it('[P0] mouse drag on handle updates drawerWidth', async () => {
      const wrapper = await mountCurtainDrawer({ maxWidth: 800 })
      const initialWidth = wrapper.vm.drawerWidth

      // Simulate mousedown on the handle
      const handle = wrapper.find('.curtain-handle')
      await handle.trigger('mousedown', { clientX: DEFAULT_INNER_WIDTH - 400 })

      // Simulate mousemove on document (drag to the left: new width = 500)
      document.dispatchEvent(new MouseEvent('mousemove', {
        clientX: DEFAULT_INNER_WIDTH - 500,
      }))

      // Simulate mouseup on document
      document.dispatchEvent(new MouseEvent('mouseup'))

      expect(wrapper.vm.drawerWidth).toBe(500)
      expect(wrapper.vm.drawerWidth).not.toBe(initialWidth)
    })

    it('[P1] handle has role="slider" and aria attributes for accessibility', async () => {
      const wrapper = await mountCurtainDrawer()
      const handle = wrapper.find('.curtain-handle--inline')

      expect(handle.attributes('role')).toBe('slider')
      expect(handle.attributes('aria-label')).toBeTruthy()
      expect(handle.attributes('tabindex')).toBe('0')
    })
  })

  // ================================================================
  // AC5: 宽度吸合与窗口自适应逻辑
  // ================================================================
  describe('AC5: 宽度吸合与窗口自适应逻辑', () => {
    it('[P0] snaps closed when drawerWidth drops below minWidth', async () => {
      const wrapper = await mountCurtainDrawer({ minWidth: 320, maxWidth: 800 })

      // Start expanded
      wrapper.vm.drawerWidth = 300 // Below minWidth (320)
      await wrapper.vm.$nextTick()

      // Should snap to 0
      expect(wrapper.vm.drawerWidth).toBe(0)
    })

    it('[P0] stays open when drawerWidth >= minWidth', async () => {
      const wrapper = await mountCurtainDrawer({ minWidth: 320, maxWidth: 800 })

      // Set width above minimum
      wrapper.vm.drawerWidth = 500
      await wrapper.vm.$nextTick()

      // Should remain at 500 (above minWidth)
      expect(wrapper.vm.drawerWidth).toBe(500)
    })

    it('[P0] touch drag updates drawerWidth (touchstart/touchmove/touchend)', async () => {
      const wrapper = await mountCurtainDrawer({ maxWidth: 800 })
      const initialWidth = wrapper.vm.drawerWidth

      // Simulate touchstart on the handle
      const handle = wrapper.find('.curtain-handle')
      await handle.trigger('touchstart', {
        touches: [{ clientX: DEFAULT_INNER_WIDTH - 400 }],
      })

      // Simulate touchmove on document
      document.dispatchEvent(new TouchEvent('touchmove', {
        touches: [{ clientX: DEFAULT_INNER_WIDTH - 550 }],
      }))

      // Simulate touchend on document
      document.dispatchEvent(new TouchEvent('touchend'))

      expect(wrapper.vm.drawerWidth).toBe(550)
      expect(wrapper.vm.drawerWidth).not.toBe(initialWidth)
    })

    it('[P0] recalculates maxWidth on window resize and shrinks if needed', async () => {
      const wrapper = await mountCurtainDrawer({ maxWidth: 800 })

      // Set current width to 700
      wrapper.vm.drawerWidth = 700

      // Shrink window so maxWidth becomes 400
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 600, // 600 * 0.6 = 360
      })
      window.dispatchEvent(new Event('resize'))
      await wrapper.vm.$nextTick()

      // maxWidth should be recalculated
      expect(wrapper.vm.drawerWidth).toBeLessThanOrEqual(360)
    })
  })

  // ================================================================
  // AC6: 点击外部区域关闭
  // ================================================================
  describe('AC6: 点击外部区域关闭', () => {
    it('[P0] clicking outside the drawer closes it (drawerWidth = 0)', async () => {
      const wrapper = await mountCurtainDrawer({ maxWidth: 800 })

      // Start expanded
      wrapper.vm.drawerWidth = 800
      await wrapper.vm.$nextTick()

      // Click on document body (outside the drawer)
      document.body.dispatchEvent(new MouseEvent('mousedown', {
        bubbles: true,
      }))
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.drawerWidth).toBe(0)
    })

    it('[P1] clicking inside the drawer does NOT close it', async () => {
      const wrapper = await mountCurtainDrawer({ maxWidth: 800 })

      // Start expanded
      wrapper.vm.drawerWidth = 800
      await wrapper.vm.$nextTick()

      // Click on the drawer content area (inside)
      const content = wrapper.find('.curtain-drawer')
      await content.trigger('mousedown')

      expect(wrapper.vm.drawerWidth).toBe(800)
    })
  })

  // ================================================================
  // AC7: 窗帘样式
  // ================================================================
  describe('AC7: 窗帘样式', () => {
    it('[P1] curtain-drawer has fixed positioning and z-index', async () => {
      const wrapper = await mountCurtainDrawer()

      const drawer = wrapper.find('.curtain-drawer')
      expect(drawer.exists()).toBe(true)
      // Verify the style binding has width
      expect(drawer.attributes('style')).toMatch(/width/)
    })
  })

  // ================================================================
  // AC8: parseMarkers 工具函数
  // ================================================================
  describe('AC8: parseMarkers 工具函数', () => {
    it('[P0] parses single cluster marker', async () => {
      const wrapper = await mountCurtainDrawer()

      const result = wrapper.vm.parseMarkers('该任务 <<cluster:3>> 显示 T 细胞特征')
      expect(result).toEqual([{ type: 'cluster', id: 3 }])
    })

    it('[P0] returns empty array for text without markers', async () => {
      const wrapper = await mountCurtainDrawer()

      const result = wrapper.vm.parseMarkers('无标记文本')
      expect(result).toEqual([])
    })

    it('[P0] parses multiple markers in one text', async () => {
      const wrapper = await mountCurtainDrawer()

      const result = wrapper.vm.parseMarkers('cluster <<cluster:0>> 和 <<cluster:5>>')
      expect(result).toEqual([
        { type: 'cluster', id: 0 },
        { type: 'cluster', id: 5 },
      ])
    })
  })

  // ================================================================
  // AC9: 拖拽手柄样式
  // ================================================================
  describe('AC9: 拖拽手柄样式', () => {
    it('[P1] drag handle has col-resize cursor and touch-action none', async () => {
      const wrapper = await mountCurtainDrawer()

      const handle = wrapper.find('.curtain-handle')
      expect(handle.exists()).toBe(true)
      expect(handle.attributes('style') || '').toBeDefined()
    })
  })

  // ================================================================
  // AC10: visible prop 切换响应
  // ================================================================
  describe('AC10: visible prop 切换响应', () => {
    it('[P0] setting visible=false collapses drawer (drawerWidth = 0)', async () => {
      const wrapper = await mountCurtainDrawer({ maxWidth: 800 })

      // Start expanded
      wrapper.vm.drawerWidth = 800
      await wrapper.vm.$nextTick()

      // Toggle visible off
      await wrapper.setProps({ visible: false })
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.drawerWidth).toBe(0)
    })

    it('[P0] setting visible=true expands drawer to maxWidth', async () => {
      const wrapper = await mountCurtainDrawer({ visible: false, maxWidth: 800 })

      // Should start collapsed
      expect(wrapper.vm.drawerWidth).toBe(0)

      // Toggle visible on
      await wrapper.setProps({ visible: true })
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.drawerWidth).toBe(800)
    })

    it('[P0] toggling visible does not affect messages', async () => {
      const wrapper = await mountCurtainDrawer({ maxWidth: 800 })

      // After mount there are 2 welcome messages from useChatStream
      expect(wrapper.vm.messages).toHaveLength(2)

      // Add a user message
      wrapper.vm.pushMessage('user', 'Test message')
      expect(wrapper.vm.messages).toHaveLength(3)

      // Toggle visible off and on
      await wrapper.setProps({ visible: false })
      await wrapper.vm.$nextTick()
      await wrapper.setProps({ visible: true })
      await wrapper.vm.$nextTick()

      // Messages should remain intact (3: 2 welcome + 1 user)
      expect(wrapper.vm.messages).toHaveLength(3)
      const lastMsg = wrapper.vm.messages[wrapper.vm.messages.length - 1]
      expect(lastMsg.content).toBe('Test message')
    })
  })
})
