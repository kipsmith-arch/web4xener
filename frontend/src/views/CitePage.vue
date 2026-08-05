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

        <div class="cite hover-lift">
          <div
            ref="bibRef"
            class="bib"
          >
            <div class="t">
              {{ cite.bib.authors }}
            </div>
            <div class="paper">
              <em>{{ cite.bib.title }}</em>
            </div>
            <div class="meta">
              {{ cite.bib.meta }}
            </div>
            <div class="subjects">
              {{ cite.bib.subjects }}
            </div>
          </div>
        </div>

        <section class="people">
          <div class="people-col hover-lift">
            <h2>{{ $t('citePage.authorsTitle') }}</h2>
            <ul>
              <li
                v-for="(author, i) in cite.authors"
                :key="author.name + '-' + i"
              >
                <span class="p-name">{{ author.name }}</span>
                <span class="p-aff">{{ author.affiliation }}</span>
              </li>
            </ul>
          </div>
          <div class="people-col hover-lift">
            <h2>{{ $t('citePage.institutionsTitle') }}</h2>
            <ul>
              <li
                v-for="(inst, i) in cite.institutions"
                :key="inst.name + '-' + i"
              >
                <span class="p-name">{{ inst.name }}</span>
                <span class="p-aff">{{ inst.location }}</span>
              </li>
            </ul>
          </div>
        </section>

        <section class="links">
          <div class="people-col hover-lift">
            <h2>{{ $t('citePage.linksTitle') }}</h2>
            <ul>
              <li
                v-for="(link, i) in cite.links"
                :key="link.label + '-' + i"
              >
                <a
                  class="p-link"
                  :href="link.href"
                  :aria-disabled="isPlaceholder(link) || undefined"
                  :tabindex="isPlaceholder(link) ? '-1' : '0'"
                  target="_blank"
                  rel="noopener noreferrer"
                  @click="(e) => guardPlaceholder(e, link)"
                >{{ link.label }}</a>
                <span
                  v-if="link.note"
                  class="p-aff"
                >{{ link.note }}</span>
              </li>
            </ul>
          </div>
        </section>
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
import { citeTemplate } from '@/config/citeTemplate'

const { t } = useI18n()

const cite = citeTemplate

const bibRef = ref(null)

// Links whose href is still a '#' placeholder: keep them selectable/copyable
// and out of the tab order, but never navigate (avoids opening a junk tab).
function isPlaceholder(link) {
  return !link.href || link.href === '#'
}

function guardPlaceholder(e, link) {
  if (isPlaceholder(link)) e.preventDefault()
}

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

.links {
  margin-top: 28px;
}

.people-col .p-link {
  color: var(--color-accent-secondary-text);
  text-decoration: none;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.people-col .p-link:hover {
  text-decoration: underline;
}

.people {
  margin-top: 28px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.people-col {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
  padding: 20px 24px;
}

.people-col h2 {
  margin: 0 0 14px;
  font-family: var(--font-mono);
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.people-col ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

.people-col li {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border);
  font-family: var(--font-mono);
  font-size: var(--font-size-sm);
}

.people-col li:last-child {
  border-bottom: none;
}

.people-col .p-name {
  color: var(--color-text);
}

.people-col .p-aff {
  color: var(--color-text-muted);
  text-align: right;
}

/* Mobile tier (<768px — contract §1.1, "mobile only" is max-width: 767px,
   NOT 760px): people columns stack, touch targets reach ≥44×44px, and no
   element may overflow the viewport horizontally. */
@media (max-width: 767px) {
  .cite-page .wrap {
    padding: 40px 16px 56px;
  }

  .people {
    grid-template-columns: 1fr;
  }

  .cite {
    padding: 18px 16px;
  }

  .cite .bib {
    overflow-wrap: anywhere;
  }

  .sec-head .copy-btn {
    min-height: 44px;
    min-width: 44px;
  }

  .people-col li {
    flex-wrap: wrap;
  }

  .people-col .p-aff {
    text-align: left;
    overflow-wrap: anywhere;
  }

  .people-col .p-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    min-width: 44px;
  }
}
</style>
