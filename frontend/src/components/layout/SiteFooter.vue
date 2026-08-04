<template>
  <footer
    class="site-footer"
    role="contentinfo"
    data-testid="site-footer"
  >
    <div class="wrap">
      <div class="foot-main">
        <span class="foot-brand">
          <img
            class="mark"
            src="@/assets/logo.svg"
            alt=""
            width="22"
            height="22"
          >
          <span class="name">{{ footer.brand }}</span>
        </span>
        <button
          class="top-btn"
          type="button"
          aria-label="Back to top"
          @click="scrollToTop"
        >
          {{ footer.topLabel }}
        </button>
      </div>
      <div class="foot-meta">
        <div class="copyright">
          {{ footer.copyright }}
        </div>
        <div class="build">
          <div class="build-desc">
            {{ footer.description }}
          </div>
          <div class="build-meta">
            {{ footer.version }} &middot; {{ footer.buildDate }}
          </div>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup>
import { defineOptions } from 'vue'
import { footerTemplate } from '@/config/footerTemplate'

defineOptions({ name: 'SiteFooter' })

const footer = footerTemplate

function scrollToTop() {
  const reduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
}
</script>

<style scoped>
.site-footer {
  border-top: 1px solid var(--color-border);
  background: var(--color-surface);
  padding: 36px 0 40px;
  color: var(--color-text-muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-sm);
}

.site-footer .wrap {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 32px;
}

.site-footer .foot-main {
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
}

.site-footer .foot-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--color-text);
}

.site-footer .foot-brand .mark {
  width: 22px;
  height: 22px;
  display: block;
}

.site-footer .foot-brand .name {
  font-size: var(--font-size-base);
  font-weight: 600;
  letter-spacing: 0.02em;
}

.site-footer .top-btn {
  appearance: none;
  background: transparent;
  border: 0;
  color: var(--color-accent-secondary);
  font: inherit;
  cursor: pointer;
  padding: 4px 0;
  margin-left: auto;
}

.site-footer .top-btn:hover {
  color: var(--color-text);
  text-decoration: underline;
}

.site-footer .foot-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid var(--color-border);
}

.site-footer .foot-meta .copyright {
  color: var(--color-text-secondary);
}

.site-footer .build {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: right;
}

.site-footer .build .build-desc {
  color: var(--color-text-muted);
}

.site-footer .build .build-meta {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

@media (max-width: 1024px) {
  .site-footer .wrap {
    padding: 0 22px;
  }
}

/* Story 24.0 hub (AC2): mobile (<768px) stacks foot-main / foot-meta
   vertically so the footer never crowds the narrow viewport. */
@media (max-width: 767px) {
  .site-footer .wrap {
    padding: 0 16px;
  }

  .site-footer .foot-main {
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }

  .site-footer .foot-meta {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    margin-top: 18px;
  }

  .site-footer .top-btn {
    margin-left: 0;
    min-height: 44px;
    min-width: 44px;
    display: inline-flex;
    align-items: center;
  }

  .site-footer .build {
    text-align: left;
  }
}
</style>
