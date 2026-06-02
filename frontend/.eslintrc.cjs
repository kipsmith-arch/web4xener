/* eslint-env node */
module.exports = {
  root: true,
  extends: [
    'plugin:vue/vue3-recommended',
  ],
  rules: {
    // 禁止 API 模块直接使用裸 axios — 必须使用 apiClient（自动注入 Bearer token）
    // 见 docs/e2e-test-pitfalls.md §API-Client-Convention
    'no-restricted-imports': ['warn', {
      name: 'axios',
      message: '请使用 apiClient (src/api/client.js) 而非裸 axios，'
        + '确保 Authorization header 由拦截器自动注入。'
        + '见 docs/e2e-test-pitfalls.md#api-client-convention',
    }],
  },
}
