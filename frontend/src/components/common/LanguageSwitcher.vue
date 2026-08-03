<template>
  <div
    class="lang-switcher"
    role="group"
    :aria-label="$t('common.language')"
  >
    <button
      type="button"
      class="lang-btn"
      :class="{ active: locale === 'en-US' }"
      :aria-pressed="locale === 'en-US'"
      data-testid="lang-switch-en"
      @click="setLocale('en-US')"
    >
      EN
    </button>
    <button
      type="button"
      class="lang-btn"
      :class="{ active: locale === 'zh-CN' }"
      :aria-pressed="locale === 'zh-CN'"
      data-testid="lang-switch-zh"
      @click="setLocale('zh-CN')"
    >
      中文
    </button>
  </div>
</template>

<script setup>
import { useLocale } from '@/i18n/useLocale'

const { locale, setLocale } = useLocale()
</script>

<style scoped>
.lang-switcher {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.lang-btn {
  background: transparent;
  color: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 4px;
  padding: 4px 10px;
  font-size: var(--font-size-xs);
  cursor: pointer;
  transition: background-color 200ms, color 200ms, border-color 200ms;
}

.lang-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}

.lang-btn.active {
  background: var(--color-surface);
  color: var(--color-primary);
  border-color: var(--color-surface);
  font-weight: var(--font-weight-semibold);
}
</style>
