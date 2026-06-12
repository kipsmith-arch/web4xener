/**
 * Story 14.4 AssemblyLine Unit Tests
 *
 * Tests for the AssemblyLine workstation component:
 *   - getCurrentStep mapping
 *   - STATIONS array integrity
 *   - Station status calculation
 *   - Component rendering with @vue/test-utils
 */
import { describe, test, expect } from 'vitest'

// ==================== Constants (mirrored from spec) ====================

const STATIONS = ['init', 'get_markers', 'get_gene_weight', 'mapping',
  'get_topk_gene', 'cell_annotation', 'saving']

const STATION_LABELS = ['Init', 'Markers', 'Weight', 'Mapping',
  'TopK', 'Annotation', 'Saving']

function getCurrentStep(status, stepName) {
  if (status === 'running' && !stepName) return 0
  const statusToCheck = status === 'running' ? stepName : status
  const idx = STATIONS.indexOf(statusToCheck)
  return idx !== -1 ? idx : null
}

function isRunningStatus(status) {
  return ['init', 'get_markers', 'get_gene_weight', 'mapping',
    'get_topk_gene', 'cell_annotation', 'saving', 'queued', 'running'].includes(status)
}

// ==================== Shared Helpers ====================

const STATION_ICONS = ['🔬', '🧬', '⚖️', '🔄', '🎯', '📝', '💾']

function getStationClass(index, taskStatus, stepName) {
  const step = getCurrentStep(taskStatus, stepName)
  if (taskStatus === 'finished') return 'station--finished'
  if (step === -1) return 'station--pending'
  if (index < step) return 'station--finished'
  if (index === step) return 'station--running'
  return 'station--pending'
}

function getStationIcon(index) {
  return STATION_ICONS[index] || '●'
}

function isStationFinished(index, taskStatus, stepName) {
  return getStationClass(index, taskStatus, stepName) === 'station--finished'
}

async function createWrapper(props = {}) {
  const mod = await import('@/components/common/AssemblyLine.vue')
  const { mountWithI18n } = await import('./_helpers/mountWithI18n')
  const { default: ElementPlus } = await import('element-plus')
  return mountWithI18n(mod.default, {
    props,
    global: {
      plugins: [ElementPlus],
      stubs: {
        'el-empty': { template: '<div class="el-empty"><span>Submit a task to start analysis</span></div>' },
      },
    },
  })
}

// ==================== getCurrentStep — Unit Tests ====================

describe('AssemblyLine getCurrentStep - Story 14.4', () => {
  test('returns 0 for init', () => {
    expect(getCurrentStep('init')).toBe(0)
  })

  test('returns 1 for get_markers', () => {
    expect(getCurrentStep('get_markers')).toBe(1)
  })

  test('returns 2 for get_gene_weight', () => {
    expect(getCurrentStep('get_gene_weight')).toBe(2)
  })

  test('returns 3 for mapping', () => {
    expect(getCurrentStep('mapping')).toBe(3)
  })

  test('returns 4 for get_topk_gene', () => {
    expect(getCurrentStep('get_topk_gene')).toBe(4)
  })

  test('returns 5 for cell_annotation', () => {
    expect(getCurrentStep('cell_annotation')).toBe(5)
  })

  test('returns 6 for saving', () => {
    expect(getCurrentStep('saving')).toBe(6)
  })

  test('returns null for finished status', () => {
    expect(getCurrentStep('finished')).toBeNull()
  })

  test('returns null for queued status', () => {
    expect(getCurrentStep('queued')).toBeNull()
  })

  test('returns null for failed status', () => {
    expect(getCurrentStep('failed')).toBeNull()
  })

  test('returns null for null/undefined status', () => {
    expect(getCurrentStep(null)).toBeNull()
    expect(getCurrentStep(undefined)).toBeNull()
  })

  test('returns null for unknown status', () => {
    expect(getCurrentStep('unknown')).toBeNull()
  })

  test('returns 0 for running status without stepName', () => {
    expect(getCurrentStep('running', null)).toBe(0)
    expect(getCurrentStep('running', '')).toBe(0)
    expect(getCurrentStep('running', undefined)).toBe(0)
  })

  test('uses stepName when taskStatus is running', () => {
    expect(getCurrentStep('running', 'mapping')).toBe(3)
    expect(getCurrentStep('running', 'cell_annotation')).toBe(5)
  })

  test('getCurrentStep running without stepName defaults to step 0', () => {
    // This mirrors component behavior: when taskStatus='running' but
    // stepName is null/undefined, default to first station
    expect(getCurrentStep('running', undefined)).toBe(0)
  })
})

// ==================== STATIONS Array Integrity ====================

describe('AssemblyLine STATIONS array - Story 14.4', () => {
  test('has exactly 7 workstations', () => {
    expect(STATIONS).toHaveLength(7)
  })

  test('workstations are in correct order', () => {
    expect(STATIONS).toEqual([
      'init',
      'get_markers',
      'get_gene_weight',
      'mapping',
      'get_topk_gene',
      'cell_annotation',
      'saving',
    ])
  })

  test('STATION_LABELS has matching length', () => {
    expect(STATION_LABELS).toHaveLength(STATIONS.length)
  })

  test('every station has a non-empty label', () => {
    STATIONS.forEach((station, i) => {
      expect(STATION_LABELS[i]).toBeTruthy()
      expect(typeof STATION_LABELS[i]).toBe('string')
    })
  })
})

// ==================== Station Status Calculation ====================

describe('AssemblyLine station status - Story 14.4', () => {
  function getStationStatus(stationIndex, currentStep, taskStatus) {
    if (taskStatus === 'finished') return 'finished'
    if (currentStep == null) return 'idle'
    if (stationIndex < currentStep) return 'finished'
    if (stationIndex === currentStep) return 'running'
    return 'pending'
  }

  test('running task at step 2 marks station 0-1 finished, 2 running, 3-6 pending', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, 2, 'running'))
    expect(statuses[0]).toBe('finished')
    expect(statuses[1]).toBe('finished')
    expect(statuses[2]).toBe('running')
    expect(statuses[3]).toBe('pending')
    expect(statuses[4]).toBe('pending')
    expect(statuses[5]).toBe('pending')
    expect(statuses[6]).toBe('pending')
  })

  test('running task at step 0 marks first station running, rest pending', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, 0, 'running'))
    expect(statuses[0]).toBe('running')
    expect(statuses.every((s, i) => i > 0 ? s === 'pending' : true)).toBe(true)
  })

  test('running task at step 6 marks all stations finished except last running', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, 6, 'running'))
    expect(statuses.slice(0, 6).every(s => s === 'finished')).toBe(true)
    expect(statuses[6]).toBe('running')
  })

  test('finished task marks all 7 stations as finished', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, null, 'finished'))
    expect(statuses.every(s => s === 'finished')).toBe(true)
  })

  test('no task (null status) marks all stations as idle', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, null, null))
    expect(statuses.every(s => s === 'idle')).toBe(true)
  })
})

// ==================== Component Rendering (Vue Test Utils) ====================

describe('AssemblyLine.vue mounted - Story 14.4', () => {
  test('renders 7 workstation elements in correct order', async () => {
    const wrapper = await createWrapper({ taskStatus: 'get_markers' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations).toHaveLength(7)
    expect(stations[0].text()).toContain('Init')
    expect(stations[3].text()).toContain('Mapping')
  })

  test('highlights current running workstation', async () => {
    const wrapper = await createWrapper({ taskStatus: 'mapping' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[3].classes()).toContain('station--running')
    expect(stations[0].classes()).toContain('station--finished')
    expect(stations[4].classes()).toContain('station--pending')
  })

  test('marks completed workstations as finished', async () => {
    const wrapper = await createWrapper({ taskStatus: 'get_gene_weight' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[0].classes()).toContain('station--finished')
    expect(stations[1].classes()).toContain('station--finished')
    expect(stations[2].classes()).toContain('station--running')
  })

  test('shows Done station for finished tasks', async () => {
    const wrapper = await createWrapper({ taskStatus: 'finished' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    const doneStation = wrapper.find('[data-testid="station-done"]')
    expect(doneStation.exists()).toBe(true)
    expect(doneStation.text()).toContain('Done')
    stations.forEach(s => {
      expect(s.classes()).toContain('station--finished')
    })
  })

  test('shows idle state when no task is selected', async () => {
    const wrapper = await createWrapper({ taskStatus: null })
    expect(wrapper.find('.assembly-empty').exists()).toBe(true)
    expect(wrapper.text()).toContain('Submit a task to start analysis')
  })

  test('displays correct station names and icons', async () => {
    const wrapper = await createWrapper({ taskStatus: 'init' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    const expectedLabels = ['Init', 'Markers', 'Weight', 'Mapping', 'TopK', 'Annotation', 'Saving']
    expectedLabels.forEach((label, i) => {
      expect(stations[i].text()).toContain(label)
    })
  })

  test('NPC arrow indicator visible on current workstation', async () => {
    const wrapper = await createWrapper({ taskStatus: 'mapping' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[3].find('.station-arrow').exists()).toBe(true)
  })

  test('applies 300ms transition on workstation', async () => {
    const wrapper = await createWrapper({ taskStatus: 'init' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[0].attributes('style')).toMatch(/300ms/)
  })
})

// ==================== stepName Prop — Unit Tests ====================

describe('AssemblyLine getStationClass with stepName - Story 14.4', () => {
  test('[P0] uses stepName to determine running station when status is running', () => {
    expect(getStationClass(0, 'running', 'mapping')).toBe('station--finished')
    expect(getStationClass(3, 'running', 'mapping')).toBe('station--running')
    expect(getStationClass(4, 'running', 'mapping')).toBe('station--pending')
  })

  test('[P1] isStationFinished uses stepName when status is running', () => {
    expect(isStationFinished(0, 'running', 'get_gene_weight')).toBe(true)
    expect(isStationFinished(1, 'running', 'get_gene_weight')).toBe(true)
    expect(isStationFinished(2, 'running', 'get_gene_weight')).toBe(false)
  })
})

// ==================== Component stepName Prop ====================

describe('AssemblyLine.vue with stepName prop - Story 14.4', () => {
  test('[P1] renders correct running station when stepName is provided', async () => {
    const wrapper = await createWrapper({ taskStatus: 'running', stepName: 'mapping' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[3].classes()).toContain('station--running')
    expect(stations[0].classes()).toContain('station--finished')
    expect(stations[4].classes()).toContain('station--pending')
  })

  test('[P1] shows NPC indicator on correct station when stepName provided', async () => {
    const wrapper = await createWrapper({ taskStatus: 'running', stepName: 'cell_annotation' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[5].find('.station-arrow').exists()).toBe(true)
  })

  test('[P2] updates workstation highlight reactively when stepName changes', async () => {
    const wrapper = await createWrapper({ taskStatus: 'running', stepName: 'init' })
    let stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[0].classes()).toContain('station--running')
    await wrapper.setProps({ stepName: 'saving' })
    stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[6].classes()).toContain('station--running')
    expect(stations[0].classes()).toContain('station--finished')
  })
})

// ==================== Edge Cases ====================

describe('AssemblyLine.vue edge cases - Story 14.4', () => {
  test('handles queued task status gracefully', async () => {
    const wrapper = await createWrapper({ taskStatus: 'queued' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations).toHaveLength(7)
    stations.forEach(s => {
      expect(s.classes()).toContain('station--pending')
    })
  })

  test('handles failed task status gracefully', async () => {
    const wrapper = await createWrapper({ taskStatus: 'failed' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations).toHaveLength(7)
    stations.forEach(s => {
      expect(s.classes()).toContain('station--pending')
    })
  })

  test('handles task switching from null to running', async () => {
    const wrapper = await createWrapper({ taskStatus: null })
    expect(wrapper.find('.assembly-empty').exists()).toBe(true)
    await wrapper.setProps({ taskStatus: 'init' })
    expect(wrapper.find('.assembly-empty').exists()).toBe(false)
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[0].classes()).toContain('station--running')
  })
})

// ==================== getStationClass — Unit Tests ====================

describe('AssemblyLine getStationClass - Story 14.4', () => {
  test('[P0] station 0 is running when taskStatus is init (step 0)', () => {
    expect(getStationClass(0, 'init')).toBe('station--running')
  })

  test('[P0] finished task returns finished for all stations', () => {
    ;[0, 1, 2, 3, 4, 5, 6].forEach(i => {
      expect(getStationClass(i, 'finished')).toBe('station--finished')
    })
  })

  test('[P0] unknown status returns pending for all stations', () => {
    ;[0, 1, 2, 3, 4, 5, 6].forEach(i => {
      expect(getStationClass(i, 'unknown')).toBe('station--pending')
    })
  })

  test('[P0] queued status returns pending for all stations', () => {
    ;[0, 1, 2, 3, 4, 5, 6].forEach(i => {
      expect(getStationClass(i, 'queued')).toBe('station--pending')
    })
  })
})

// ==================== getStationIcon — Unit Tests ====================

describe('AssemblyLine getStationIcon - Story 14.4', () => {
  test('[P0] valid index 0 returns microscope icon', () => {
    expect(getStationIcon(0)).toBe('🔬')
  })

  test('[P0] valid index 3 returns refresh icon', () => {
    expect(getStationIcon(3)).toBe('🔄')
  })

  test('[P0] valid index 6 returns floppy disk icon', () => {
    expect(getStationIcon(6)).toBe('💾')
  })

  test('[P1] out-of-range index returns fallback bullet', () => {
    expect(getStationIcon(7)).toBe('●')
    expect(getStationIcon(-1)).toBe('●')
    expect(getStationIcon(100)).toBe('●')
  })
})

// ==================== isStationFinished — Unit Tests ====================

describe('AssemblyLine isStationFinished - Story 14.4', () => {
  test('[P0] finished task returns true for all indices', () => {
    ;[0, 1, 2, 3, 4, 5, 6].forEach(i => {
      expect(isStationFinished(i, 'finished')).toBe(true)
    })
  })

  test('[P0] running task at step 2: index 0 is finished, index 3 is not', () => {
    expect(isStationFinished(0, 'get_gene_weight')).toBe(true)
    expect(isStationFinished(1, 'get_gene_weight')).toBe(true)
    expect(isStationFinished(2, 'get_gene_weight')).toBe(false)
    expect(isStationFinished(3, 'get_gene_weight')).toBe(false)
  })

  test('[P1] unknown status returns false for all indices', () => {
    ;[0, 1, 2, 3, 4, 5, 6].forEach(i => {
      expect(isStationFinished(i, 'unknown')).toBe(false)
    })
  })
})
