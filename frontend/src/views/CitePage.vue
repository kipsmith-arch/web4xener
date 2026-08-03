<template>
  <div class="cite-page">
    <main>
      <div class="wrap">
        <div class="sec-head">
          <h1>{{ $t('citePage.title') }}</h1>
          <el-button
            size="small"
            :icon="CopyDocument"
            class="copy-btn"
            data-testid="cite-copy"
            @click="copyCitation"
          >
            {{ $t('citePage.copy') }}
          </el-button>
          <p class="desc">
            {{ $t('citePage.desc') }}
          </p>
        </div>

        <div class="cite">
          <div
            ref="bibRef"
            class="bib"
          >
            <div class="t">
              [author names withheld &mdash; paper under review]
            </div>
            <div class="paper">
              <em>Xener: cross-species single-cell annotation through knowledge-graph propagation of marker orthologs.</em>
            </div>
            <div class="meta">
              BGI Research Group &middot; preprint forthcoming &middot; 2026
            </div>
            <div class="subjects">
              Subjects: cross-species single-cell annotation, plant model species, knowledge-graph propagation.
            </div>
          </div>

          <div class="links">
            <a
              href="#"
              aria-disabled="true"
              tabindex="-1"
              class="placeholder"
              @click.prevent
            >[ Paper PDF ] &middot; doi:10.xxxx/xxxxx</a>
            <a
              href="#"
              aria-disabled="true"
              tabindex="-1"
              class="placeholder"
              @click.prevent
            >[ GitHub ] &middot; github.com/&lt;org&gt;/xener</a>
            <a
              href="#"
              aria-disabled="true"
              tabindex="-1"
              class="placeholder"
              @click.prevent
            >/docs &middot; API &amp; CLI</a>
            <a
              href="#"
              aria-disabled="true"
              tabindex="-1"
              class="placeholder"
              @click.prevent
            >placeholder@example.invalid</a>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { CopyDocument } from '@element-plus/icons-vue'
import { ElNotification } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { copyText } from '@/utils/clipboard'

const { t } = useI18n()

const bibRef = ref(null)

// Toast below the sticky 60px TopNav so it never covers the nav tabs.
function toast(type, message) {
  ElNotification({ type, message, position: 'top-right', offset: 70, duration: 2000 })
}

// Copy the .bib block verbatim: each direct child div becomes one line,
// joined by newlines. Reads from the rendered DOM so the copied text
// matches exactly what the user sees (HTML entities resolved to chars).
async function copyCitation() {
  const el = bibRef.value
  if (!el) {
    toast('error', t('citePage.copyFailed'))
    return
  }
  const text = [...el.children].map((c) => c.textContent.trim()).join('\n')
  const ok = await copyText(text)
  ok ? toast('success', t('citePage.copySuccess')) : toast('error', t('citePage.copyFailed'))
}
</script>

<style scoped>
.cite-page {
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-sans);
  min-height: calc(100vh - 60px);
  -webkit-font-smoothing: antialiased;
}

.cite-page .wrap {
  max-width: 960px;
  margin: 0 auto;
  padding: 56px 24px 80px;
}

.sec-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
}

.sec-head h1 {
  margin: 0;
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-semibold);
}

.sec-head .desc {
  flex-basis: 100%;
  margin: 0 0 32px;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
}

.sec-head .copy-btn {
  flex-shrink: 0;
}

.cite {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
  padding: 24px 28px;
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 28px;
  align-items: start;
}

.cite .bib {
  font-family: var(--font-mono);
  font-size: var(--font-size-sm);
  line-height: 1.7;
  color: var(--color-text-secondary);
}

.cite .bib .t {
  color: var(--color-text);
}

.cite .bib .paper {
  margin-top: 6px;
}

.cite .bib .meta,
.cite .bib .subjects {
  margin-top: 6px;
  color: var(--color-text-muted);
}

.cite .links {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: var(--font-size-sm);
}

.cite .links a {
  color: var(--color-accent-secondary);
}

.cite .links .placeholder {
  color: var(--color-text-muted);
  text-decoration: none;
  cursor: not-allowed;
}

.cite .links .placeholder:hover {
  color: var(--color-text-muted);
  text-decoration: none;
}

@media (max-width: 760px) {
  .cite {
    grid-template-columns: 1fr;
  }
}
</style>
