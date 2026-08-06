<template>
  <header
    class="top-nav"
    data-testid="top-nav"
  >
    <div class="top-nav-inner">
      <router-link
        to="/"
        class="brand"
        :aria-label="$t('nav.goHome')"
        data-testid="logo-home"
      >
        <img
          src="@/assets/logo.svg"
          alt="Xener"
          width="24"
          height="24"
        >
        <span class="brand-name">Xener</span>
      </router-link>

      <nav
        class="nav-links"
        :class="{ 'nav-links--open': menuOpen }"
        aria-label="Primary"
        data-testid="nav-links"
        @click="closeMenu"
      >
        <router-link
          to="/"
          class="nav-link"
          data-testid="nav-home"
        >
          {{ $t('nav.home') }}
        </router-link>
        <router-link
          to="/try"
          class="nav-link"
          data-testid="nav-try"
        >
          {{ $t('nav.try') }}
        </router-link>
        <router-link
          to="/gene-table"
          class="nav-link"
          data-testid="nav-gene-table"
        >
          {{ $t('nav.geneTable') }}
        </router-link>
        <router-link
          to="/cite"
          class="nav-link"
          data-testid="nav-cite"
        >
          {{ $t('nav.cite') }}
        </router-link>
      </nav>

      <div class="top-nav-actions">
        <div class="user-area">
          <template v-if="isLoggedIn">
            <span
              class="user-email"
              data-testid="user-email"
            >{{ currentUser.email }}</span>
            <button
              class="logout-btn"
              data-testid="logout-btn"
              @click="emit('logout')"
            >
              {{ $t('nav.logout') }}
            </button>
          </template>
          <template v-else>
            <button
              class="login-btn"
              data-testid="login-trigger"
              @click="emit('login-click')"
            >
              {{ $t('nav.login') }}
            </button>
          </template>
        </div>

        <!-- Story 24.0 hub (AC2): hamburger shown only below the tablet
             breakpoint (<768px); expands/collapses the nav-links dropdown.
             Touch target ≥44×44px, with aria-expanded + aria-label. -->
        <button
          class="nav-hamburger"
          type="button"
          data-testid="nav-hamburger"
          :aria-expanded="menuOpen ? 'true' : 'false'"
          :aria-label="menuOpen ? $t('nav.closeMenu') : $t('nav.menu')"
          @click="toggleMenu"
        >
          <span class="hamburger-bar" />
          <span class="hamburger-bar" />
          <span class="hamburger-bar" />
        </button>
      </div>
    </div>
  </header>
</template>

<script setup>
import { ref } from 'vue'
import { useAuth } from '@/composables/useAuth'

const emit = defineEmits(['login-click', 'logout'])

const { currentUser, isLoggedIn } = useAuth()

const menuOpen = ref(false)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function closeMenu() {
  menuOpen.value = false
}
</script>

<style scoped>
.top-nav {
  position: sticky;
  top: 0;
  z-index: 100;
  height: 60px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  display: flex;
  align-items: center;
}

.top-nav-inner {
  width: 100%;
  padding: 0 24px;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 28px;
}

.brand {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: 8px;
  text-decoration: none;
  color: var(--color-text);
  flex-shrink: 0;
}

.brand img {
  display: block;
}

.brand-name {
  font-family: var(--font-mono);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0.02em;
}

.nav-links {
  display: flex;
  align-items: center;
  justify-self: center;
  gap: 22px;
  font-size: var(--font-size-base);
}

.nav-link {
  color: var(--color-text-secondary);
  text-decoration: none;
  padding: 6px 2px;
  border-bottom: 2px solid transparent;
  transition: color var(--transition-fast), border-color var(--transition-fast);
}

.nav-link:hover {
  color: var(--color-accent-secondary-text);
}

.nav-link.router-link-exact-active {
  color: var(--color-primary);
  border-bottom-color: var(--color-primary);
  font-weight: var(--font-weight-semibold);
}

.user-area {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

/* Story 24.0 hub (AC2): groups the login/logout area with the hamburger so
   the third grid column stays self-contained at every breakpoint. min-width:0
   lets the login area shrink so a long email + logout never push the
   hamburger off the right edge on narrow (<768px) viewports. */
.top-nav-actions {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

/* Hamburger — desktop-hidden by default, mobile-only via the media query. */
.nav-hamburger {
  display: none;
  appearance: none;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 44px;
  height: 44px;
  min-width: 44px;
  cursor: pointer;
  padding: 0;
  transition: background-color var(--transition-fast), border-color var(--transition-fast);
}

.nav-hamburger:hover {
  background: var(--color-primary-light);
  border-color: var(--color-primary-light);
}

.hamburger-bar {
  display: block;
  width: 18px;
  height: 2px;
  border-radius: 1px;
  background: var(--color-text);
  transition: transform var(--transition-fast), opacity var(--transition-fast);
}

.nav-hamburger[aria-expanded='true'] .hamburger-bar:nth-child(1) {
  transform: translateY(6px) rotate(45deg);
}

.nav-hamburger[aria-expanded='true'] .hamburger-bar:nth-child(2) {
  opacity: 0;
}

.nav-hamburger[aria-expanded='true'] .hamburger-bar:nth-child(3) {
  transform: translateY(-6px) rotate(-45deg);
}

.user-email {
  font-size: var(--font-size-base);
  color: var(--color-text-secondary);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.login-btn {
  background: var(--color-primary);
  color: var(--color-text-inverse);
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-md);
  padding: 6px 18px;
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.login-btn:hover {
  background: color-mix(in srgb, var(--color-primary) 88%, #000);
  border-color: color-mix(in srgb, var(--color-primary) 88%, #000);
}

.logout-btn {
  background: transparent;
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 4px 12px;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.logout-btn:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
  border-color: var(--color-primary-light);
}

.top-nav a:focus-visible,
.top-nav button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Story 24.0 hub (AC2): mobile only (<768px, aligned to --bp-tablet).
   Nav links collapse into a hamburger dropdown; touch targets ≥44px. */
@media (max-width: 767px) {
  .top-nav-inner {
    padding: 0 12px;
    gap: 12px;
  }

  .nav-links {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    display: none;
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    background: var(--color-surface);
    border-bottom: 1px solid var(--color-border);
    box-shadow: var(--shadow-md);
    padding: 8px 16px 12px;
    z-index: 99;
  }

  .nav-links--open {
    display: flex;
  }

  .nav-link {
    min-height: 44px;
    display: flex;
    align-items: center;
    padding: 8px 4px;
    border-bottom: 1px solid var(--color-border-light);
  }

  .nav-link:last-child {
    border-bottom: none;
  }

  .nav-link.router-link-exact-active {
    border-bottom-color: transparent;
  }

  .nav-hamburger {
    display: inline-flex;
  }
}
</style>
