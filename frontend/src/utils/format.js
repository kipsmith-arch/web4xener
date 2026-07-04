let _locale = null
export function _setFormatLocale(locale) { _locale = locale }

function resolveLocale() {
  if (_locale) return _locale
  try {
    const nav = navigator?.languages?.[0] || navigator?.language || 'en-US'
    return nav
  } catch {
    return 'en-US'
  }
}

export function formatTime(timeStr) {
  if (!timeStr) return '-'
  const date = new Date(timeStr)
  if (isNaN(date.getTime())) return '-'
  try {
    return date.toLocaleString(resolveLocale(), {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    try {
      return date.toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return '-'
    }
  }
}

const ALLOWED_SPECIES = [
  'arabidopsis_thaliana', 'zea_mays', 'glycine_max', 'oryza_sativa',
  'solanum_lycopersicum', 'nicotiana_tabacum', 'triticum_aestivum',
  'populus_alba_var_pyramidalis', 'gossypium_bickii', 'medicago_truncatula',
  'manihot_esculenta', 'catharanthus_roseus', 'fragaria_vesca', 'brassica_rapa',
  'populus_alba_x_populus_glandulosa', 'nicotiana_attenuata', 'gossypium_hirsutum',
  'bombax_ceiba',
]

export function formatSpecies(speciesList) {
  if (!speciesList?.length) return '-'
  const allowedLower = ALLOWED_SPECIES.map(s => s.toLowerCase())
  return speciesList
    .filter(s => allowedLower.includes(s.toLowerCase()))
    .map(s => s.replace(/_/g, ' '))
    .join(', ')
}

export function formatOrgan(organ) {
  if (!organ) return '-'
  if (organ.toLowerCase() === 'unknown') return '-'
  return organ
}

const STATUS_TEXT_MAP = {
  finished: 'Success',
  failed: 'Failed',
  running: 'Running',
  queued: 'Queued',
  timeout: 'Timeout',
}

export function getStatusText(status) {
  return STATUS_TEXT_MAP[status] || status
}

export function getStatusDotColor(status) {
  const map = {
    finished: '#10B981',
    failed: '#EF4444',
    running: '#F59E0B',
    init: '#94A3B8',
    queued: '#94A3B8',
    timeout: '#D97706',
  }
  return map[status] || '#94A3B8'
}

export function getProgressStatus(status) {
  if (status === 'failed') return 'exception'
  if (status === 'timeout') return 'warning'
  return null
}

const RUNNING_STATUSES = ['init', 'get_gene_weight', 'mapping',
  'get_topk_gene', 'cell_annotation', 'saving', 'queued', 'running']

export function isRunningStatus(status) {
  return RUNNING_STATUSES.includes(status)
}

const STATUS_TYPE_MAP = {
  finished: 'success',
  failed: 'danger',
  running: 'warning',
  queued: 'info',
  timeout: 'warning',
}

export function getStatusType(status) {
  return STATUS_TYPE_MAP[status] || 'info'
}
