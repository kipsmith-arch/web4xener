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
        <span class="brand-name">xener</span>
      </router-link>

      <nav
        class="nav-links"
        aria-label="Primary"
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
    </div>
  </header>
</template>

<script setup>
import { useAuth } from '@/composables/useAuth'

const emit = defineEmits(['login-click', 'logout'])

const { currentUser, isLoggedIn } = useAuth()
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
}

.user-email {
  font-size: var(--font-size-base);
  color: var(--color-text-secondary);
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

@media (max-width: 768px) {
  .nav-links {
    display: none;
  }
}
</style>
