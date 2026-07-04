/**
 * Story 14.4 + 18.C3 AssemblyLine Unit Tests
 *
 * Tests for the AssemblyLine workstation component:
 *   - getCurrentStep mapping (6 stations after 18.C3 refactor)
 *   - STATIONS array integrity
 *   - Station status calculation
 *   - Component rendering with @vue/test-utils
 *   - i18n key completeness (18.C3)
 */
import { describe, test, expect } from 'vitest'

// ==================== Constants (6 stations — Story 18.C3) ====================

const STATIONS = ['init', 'get_gene_weight', 'mapping',
  'get_topk_gene', 'cell_annotation', 'saving']

const STATION_LABELS = ['Init', 'Weight', 'Mapping',
  'TopK', 'Annotation', 'Saving']

function getCurrentStep(status, stepName) {
  if (status === 'running' && !stepName) return 0
  const statusToCheck = status === 'running' ? stepName : status
  const idx = STATIONS.indexOf(statusToCheck)
  return idx !== -1 ? idx : null
}

function isRunningStatus(status) {
  return ['init', 'get_gene_weight', 'mapping',
    'get_topk_gene', 'cell_annotation', 'saving', 'queued', 'running'].includes(status)
}

// ==================== Shared Helpers ====================

const STATION_ICONS = ['🔬', '⚖️', '🔄', '🎯', '📝', '💾']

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

// stationI18nKey — mirrors AssemblyLine.vue's mapping from backend step keys to i18n short keys
function stationI18nKey(key) {
  const map = { get_gene_weight: 'weight', get_topk_gene: 'topk', cell_annotation: 'annotation' }
  return map[key] || key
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

describe('AssemblyLine getCurrentStep - Story 14.4 + 18.C3', () => {
  test('returns 0 for init', () => {
    expect(getCurrentStep('init')).toBe(0)
  })

  test('get_markers no longer exists as a station (removed in 18.C3)', () => {
    expect(getCurrentStep('get_markers')).toBeNull()
  })

  test('returns 1 for get_gene_weight (shifted from 2 after removing get_markers)', () => {
    expect(getCurrentStep('get_gene_weight')).toBe(1)
  })

  test('returns 2 for mapping (shifted from 3)', () => {
    expect(getCurrentStep('mapping')).toBe(2)
  })

  test('returns 3 for get_topk_gene (shifted from 4)', () => {
    expect(getCurrentStep('get_topk_gene')).toBe(3)
  })

  test('returns 4 for cell_annotation (shifted from 5)', () => {
    expect(getCurrentStep('cell_annotation')).toBe(4)
  })

  test('returns 5 for saving (shifted from 6)', () => {
    expect(getCurrentStep('saving')).toBe(5)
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
    expect(getCurrentStep('running', 'mapping')).toBe(2)
    expect(getCurrentStep('running', 'cell_annotation')).toBe(4)
  })

  test('getCurrentStep running without stepName defaults to step 0', () => {
    // This mirrors component behavior: when taskStatus='running' but
    // stepName is null/undefined, default to first station
    expect(getCurrentStep('running', undefined)).toBe(0)
  })
})

// ==================== STATIONS Array Integrity ====================

describe('AssemblyLine STATIONS array - Story 14.4 + 18.C3', () => {
  test('has exactly 6 workstations (get_markers removed in 18.C3)', () => {
    expect(STATIONS).toHaveLength(6)
  })

  test('workstations are in correct order without get_markers', () => {
    expect(STATIONS).toEqual([
      'init',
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

describe('AssemblyLine station status - Story 14.4 + 18.C3', () => {
  function getStationStatus(stationIndex, currentStep, taskStatus) {
    if (taskStatus === 'finished') return 'finished'
    if (currentStep == null) return 'idle'
    if (stationIndex < currentStep) return 'finished'
    if (stationIndex === currentStep) return 'running'
    return 'pending'
  }

  test('running task at step 1 marks station 0 finished, 1 running, 2-5 pending', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, 1, 'running'))
    expect(statuses[0]).toBe('finished')
    expect(statuses[1]).toBe('running')
    expect(statuses[2]).toBe('pending')
    expect(statuses[3]).toBe('pending')
    expect(statuses[4]).toBe('pending')
    expect(statuses[5]).toBe('pending')
  })

  test('running task at step 0 marks first station running, rest pending', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, 0, 'running'))
    expect(statuses[0]).toBe('running')
    expect(statuses.every((s, i) => i > 0 ? s === 'pending' : true)).toBe(true)
  })

  test('running task at step 5 marks all stations finished except last running', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, 5, 'running'))
    expect(statuses.slice(0, 5).every(s => s === 'finished')).toBe(true)
    expect(statuses[5]).toBe('running')
  })

  test('finished task marks all 6 stations as finished', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, null, 'finished'))
    expect(statuses.every(s => s === 'finished')).toBe(true)
    expect(statuses).toHaveLength(6)
  })

  test('no task (null status) marks all 6 stations as idle', () => {
    const statuses = STATIONS.map((_, i) => getStationStatus(i, null, null))
    expect(statuses.every(s => s === 'idle')).toBe(true)
    expect(statuses).toHaveLength(6)
  })
})

// ==================== Component Rendering (Vue Test Utils) ====================

describe('AssemblyLine.vue mounted - Story 14.4 + 18.C3', () => {
  test('renders 6 workstation elements in correct order', async () => {
    const wrapper = await createWrapper({ taskStatus: 'get_gene_weight' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations).toHaveLength(6)
    expect(stations[0].text()).toContain('Init')
    expect(stations[2].text()).toContain('Mapping')
  })

  test('highlights current running workstation at corrected index', async () => {
    const wrapper = await createWrapper({ taskStatus: 'mapping' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[2].classes()).toContain('station--running')
    expect(stations[0].classes()).toContain('station--finished')
    expect(stations[3].classes()).toContain('station--pending')
  })

  test('marks completed workstations with corrected indexing', async () => {
    const wrapper = await createWrapper({ taskStatus: 'get_gene_weight' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[0].classes()).toContain('station--finished')
    expect(stations[1].classes()).toContain('station--running')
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

  test('displays correct 6 station names (Markers removed)', async () => {
    const wrapper = await createWrapper({ taskStatus: 'init' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    const expectedLabels = ['Init', 'Weight', 'Mapping', 'TopK', 'Annotation', 'Saving']
    expectedLabels.forEach((label, i) => {
      expect(stations[i].text()).toContain(label)
    })
    // Verify Markers is NOT present
    expect(wrapper.text()).not.toContain('Markers')
  })

  test('NPC arrow indicator visible on current workstation', async () => {
    const wrapper = await createWrapper({ taskStatus: 'mapping' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[2].find('.station-arrow').exists()).toBe(true)
  })

  test('applies 300ms transition class on workstation', async () => {
    const wrapper = await createWrapper({ taskStatus: 'init' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[0].classes()).toContain('station--animated')
  })
})

// ==================== stepName Prop — Unit Tests ====================

describe('AssemblyLine getStationClass with stepName - Story 14.4', () => {
  test('[P0] uses stepName to determine running station when status is running', () => {
    expect(getStationClass(0, 'running', 'mapping')).toBe('station--finished')
    expect(getStationClass(2, 'running', 'mapping')).toBe('station--running')
    expect(getStationClass(3, 'running', 'mapping')).toBe('station--pending')
  })

  test('[P1] isStationFinished uses stepName when status is running', () => {
    expect(isStationFinished(0, 'running', 'get_gene_weight')).toBe(true)
    expect(isStationFinished(1, 'running', 'get_gene_weight')).toBe(false)
  })
})

// ==================== Component stepName Prop ====================

describe('AssemblyLine.vue with stepName prop - Story 14.4', () => {
  test('[P1] renders correct running station when stepName is provided', async () => {
    const wrapper = await createWrapper({ taskStatus: 'running', stepName: 'mapping' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[2].classes()).toContain('station--running')
    expect(stations[0].classes()).toContain('station--finished')
    expect(stations[3].classes()).toContain('station--pending')
  })

  test('[P1] shows NPC indicator on correct station when stepName provided', async () => {
    const wrapper = await createWrapper({ taskStatus: 'running', stepName: 'cell_annotation' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[4].find('.station-arrow').exists()).toBe(true)
  })

  test('[P2] updates workstation highlight reactively when stepName changes', async () => {
    const wrapper = await createWrapper({ taskStatus: 'running', stepName: 'init' })
    let stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[0].classes()).toContain('station--running')
    await wrapper.setProps({ stepName: 'saving' })
    stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations[5].classes()).toContain('station--running')
    expect(stations[0].classes()).toContain('station--finished')
  })
})

// ==================== Edge Cases ====================

describe('AssemblyLine.vue edge cases - Story 14.4', () => {
  test('handles queued task status gracefully', async () => {
    const wrapper = await createWrapper({ taskStatus: 'queued' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations).toHaveLength(6)
    stations.forEach(s => {
      expect(s.classes()).toContain('station--pending')
    })
  })

  test('handles failed task status gracefully', async () => {
    const wrapper = await createWrapper({ taskStatus: 'failed' })
    const stations = wrapper.findAll('[data-testid^="station-"]')
    expect(stations).toHaveLength(6)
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

  test('[P0] finished task returns finished for all 6 stations', () => {
    ;[0, 1, 2, 3, 4, 5].forEach(i => {
      expect(getStationClass(i, 'finished')).toBe('station--finished')
    })
  })

  test('[P0] unknown status returns pending for all 6 stations', () => {
    ;[0, 1, 2, 3, 4, 5].forEach(i => {
      expect(getStationClass(i, 'unknown')).toBe('station--pending')
    })
  })

  test('[P0] queued status returns pending for all 6 stations', () => {
    ;[0, 1, 2, 3, 4, 5].forEach(i => {
      expect(getStationClass(i, 'queued')).toBe('station--pending')
    })
  })
})

// ==================== getStationIcon — Unit Tests ====================

describe('AssemblyLine getStationIcon - Story 14.4', () => {
  test('[P0] valid index 0 returns microscope icon', () => {
    expect(getStationIcon(0)).toBe('🔬')
  })

  test('[P0] valid index 1 returns Weight icon (was Markers in 7-station)', () => {
    expect(getStationIcon(1)).toBe('⚖️')
  })

  test('[P0] valid index 2 returns refresh icon', () => {
    expect(getStationIcon(2)).toBe('🔄')
  })

  test('[P0] valid index 5 returns floppy disk icon', () => {
    expect(getStationIcon(5)).toBe('💾')
  })

  test('[P1] out-of-range index returns fallback bullet', () => {
    expect(getStationIcon(6)).toBe('●')
    expect(getStationIcon(-1)).toBe('●')
    expect(getStationIcon(100)).toBe('●')
  })
})

// ==================== isStationFinished — Unit Tests ====================

describe('AssemblyLine isStationFinished - Story 14.4', () => {
  test('[P0] finished task returns true for all 6 indices', () => {
    ;[0, 1, 2, 3, 4, 5].forEach(i => {
      expect(isStationFinished(i, 'finished')).toBe(true)
    })
  })

  test('[P0] running task at step 1: index 0 is finished, index 2 is not', () => {
    expect(isStationFinished(0, 'get_gene_weight')).toBe(true)
    expect(isStationFinished(1, 'get_gene_weight')).toBe(false)
    expect(isStationFinished(2, 'get_gene_weight')).toBe(false)
  })

  test('[P1] unknown status returns false for all 6 indices', () => {
    ;[0, 1, 2, 3, 4, 5].forEach(i => {
      expect(isStationFinished(i, 'unknown')).toBe(false)
    })
  })
})

// ==================== stationI18nKey — Unit Tests (Story 18.C3) ====================

describe('stationI18nKey - Story 18.C3', () => {
  const i18nKeyMap = {
    init: 'init',
    get_gene_weight: 'weight',
    mapping: 'mapping',
    get_topk_gene: 'topk',
    cell_annotation: 'annotation',
    saving: 'saving',
  }

  test('maps all 6 station keys to correct i18n short keys', () => {
    Object.entries(i18nKeyMap).forEach(([backendKey, expectedI18nKey]) => {
      expect(stationI18nKey(backendKey)).toBe(expectedI18nKey)
    })
  })

  test('returns key unchanged for init, mapping, saving (no mapping needed)', () => {
    expect(stationI18nKey('init')).toBe('init')
    expect(stationI18nKey('mapping')).toBe('mapping')
    expect(stationI18nKey('saving')).toBe('saving')
  })

  test('maps get_gene_weight to weight', () => {
    expect(stationI18nKey('get_gene_weight')).toBe('weight')
  })

  test('maps get_topk_gene to topk', () => {
    expect(stationI18nKey('get_topk_gene')).toBe('topk')
  })

  test('maps cell_annotation to annotation', () => {
    expect(stationI18nKey('cell_annotation')).toBe('annotation')
  })

  test('returns unknown keys unchanged (fallthrough)', () => {
    expect(stationI18nKey('unknown_step')).toBe('unknown_step')
    expect(stationI18nKey('')).toBe('')
  })

  test('all i18n short keys match assembly.steps entries in en-US locale', async () => {
    const mod = await import('@/i18n/locales/en-US.js')
    const enUS = mod.default || mod
    Object.values(i18nKeyMap).forEach(shortKey => {
      expect(enUS.assembly.steps).toHaveProperty(shortKey)
    })
  })

  test('all i18n short keys match assembly.steps entries in zh-CN locale', async () => {
    const mod = await import('@/i18n/locales/zh-CN.js')
    const zhCN = mod.default || mod
    Object.values(i18nKeyMap).forEach(shortKey => {
      expect(zhCN.assembly.steps).toHaveProperty(shortKey)
    })
  })
})

// ==================== i18n Key Completeness Tests (Story 18.C3) ====================

async function loadEnUS() {
  const mod = await import('@/i18n/locales/en-US.js')
  return mod.default || mod
}

async function loadZhCN() {
  const mod = await import('@/i18n/locales/zh-CN.js')
  return mod.default || mod
}

describe('i18n assembly.steps keys - Story 18.C3', () => {
  test('assembly.steps keys exist in en-US locale', async () => {
    const enUS = await loadEnUS()
    const stepKeys = ['init', 'weight', 'mapping', 'topk', 'annotation', 'saving']
    expect(enUS.assembly).toBeDefined()
    expect(enUS.assembly.steps).toBeDefined()
    stepKeys.forEach(key => {
      expect(enUS.assembly.steps).toHaveProperty(key)
    })
  })

  test('assembly.steps keys exist in zh-CN locale', async () => {
    const zhCN = await loadZhCN()
    const stepKeys = ['init', 'weight', 'mapping', 'topk', 'annotation', 'saving']
    expect(zhCN.assembly).toBeDefined()
    expect(zhCN.assembly.steps).toBeDefined()
    stepKeys.forEach(key => {
      expect(zhCN.assembly.steps).toHaveProperty(key)
    })
  })

  test('assembly.steps values are non-empty strings in both locales', async () => {
    const enUS = await loadEnUS()
    const zhCN = await loadZhCN()
    const stepKeys = ['init', 'weight', 'mapping', 'topk', 'annotation', 'saving']
    stepKeys.forEach(key => {
      expect(enUS.assembly.steps[key]).toBeTruthy()
      expect(typeof enUS.assembly.steps[key]).toBe('string')
      expect(zhCN.assembly.steps[key]).toBeTruthy()
      expect(typeof zhCN.assembly.steps[key]).toBe('string')
    })
  })
})

describe('i18n report.* namespace keys - Story 18.C3', () => {
  async function loadLocale(localeName) {
    const mod = await import(`@/i18n/locales/${localeName}.js`)
    return mod.default || mod
  }

  test('report.meta.* keys exist in both locales', async () => {
    const enUS = await loadLocale('en-US')
    const zhCN = await loadLocale('zh-CN')
    const keys = ['title', 'organ', 'species', 'clusterKey', 'submitTime', 'clusters', 'celltypes', 'downloadZip']
    keys.forEach(key => {
      expect(enUS.report.meta).toHaveProperty(key)
      expect(zhCN.report.meta).toHaveProperty(key)
    })
  })

  test('report.weight.* keys exist in both locales', async () => {
    const enUS = await loadLocale('en-US')
    const zhCN = await loadLocale('zh-CN')
    const keys = ['title', 'celltype', 'weight']
    keys.forEach(key => {
      expect(enUS.report.weight).toHaveProperty(key)
      expect(zhCN.report.weight).toHaveProperty(key)
    })
  })

  test('report.bestHomolo.* keys exist in both locales', async () => {
    const enUS = await loadLocale('en-US')
    const zhCN = await loadLocale('zh-CN')
    ;['title', 'gene', 'homolo'].forEach(key => {
      expect(enUS.report.bestHomolo).toHaveProperty(key)
      expect(zhCN.report.bestHomolo).toHaveProperty(key)
    })
  })

  test('report.subcluster.* keys exist in both locales', async () => {
    const enUS = await loadLocale('en-US')
    const zhCN = await loadLocale('zh-CN')
    ;['title', 'generate', 'save', 'empty', 'saved'].forEach(key => {
      expect(enUS.report.subcluster).toHaveProperty(key)
      expect(zhCN.report.subcluster).toHaveProperty(key)
    })
  })

  test('report.candidate.* keys exist in both locales', async () => {
    const enUS = await loadLocale('en-US')
    const zhCN = await loadLocale('zh-CN')
    ;['side1', 'side2', 'title'].forEach(key => {
      expect(enUS.report.candidate).toHaveProperty(key)
      expect(zhCN.report.candidate).toHaveProperty(key)
    })
  })

  test('report.section.meta.title exists (placeholder renamed to avoid conflict)', async () => {
    const enUS = await loadLocale('en-US')
    const zhCN = await loadLocale('zh-CN')
    expect(enUS.report.section.meta.title).toBe('Meta Information')
    expect(zhCN.report.section.meta.title).toBe('元信息')
  })

  test('curtain.* keys exist in both locales', async () => {
    const enUS = await loadLocale('en-US')
    const zhCN = await loadLocale('zh-CN')
    ;['placeholder', 'send', 'ariaLabel', 'sampleMessage1', 'sampleMessage2', 'newMessages'].forEach(key => {
      expect(enUS.curtain).toHaveProperty(key)
      expect(zhCN.curtain).toHaveProperty(key)
    })
  })

  test('no duplicate report key (single merged report object)', async () => {
    const enUS = await loadLocale('en-US')
    // After fix: report.meta should have organ AND not be just a string
    expect(typeof enUS.report.meta).toBe('object')
    expect(enUS.report.meta.organ).toBeTruthy()
    // report.title should exist at top level (from merged ReportHeader)
    expect(enUS.report.title).toBeTruthy()
    // report.section should exist (renamed section placeholders)
    expect(enUS.report.section).toBeTruthy()
  })
})
