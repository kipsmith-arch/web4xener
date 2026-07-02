import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import '@/assets/design-tokens.css'
import '@/assets/print.css'
import App from './App.vue'
import router from './router'
import i18n from './i18n'

const app = createApp(App)
app.use(createPinia())
app.use(i18n)
// ElementPlus is still registered globally so el-* components (el-header,
// el-button, el-config-provider, el-pagination, etc.) are auto-installed.
// The locale is no longer bound here — App.vue owns
// <el-config-provider :locale="elLocale"> so the EP locale follows the
// active i18n locale reactively.
app.use(ElementPlus)
app.use(router)
app.mount('#app')
