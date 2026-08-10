# Review Prompt — Edge Case Hunter

Invoke the `bmad-review-edge-case-hunter` skill on this diff:

```
diff --git a/frontend/src/App.vue b/frontend/src/App.vue
index 9b53588..cd1e461 100644
--- a/frontend/src/App.vue
+++ b/frontend/src/App.vue
@@ -2,6 +2,7 @@
   <el-config-provider :locale="elLocale">
     <div id="app">
       <div
+        v-if="route.name === 'Landing'"
         class="bg-cells"
         aria-hidden="true"
       />
@@ -27,14 +28,14 @@
       <LoginModal
         v-model:visible="showLoginModal"
         @login-success="handleLoginSuccess"
-      />
+      />
     </div>
   </el-config-provider>
 </template>
 
 <script setup>
 import { ref, computed } from 'vue'
-import { useRouter } from 'vue-router'
+import { useRouter, useRoute } from 'vue-router'
 import { useAuth } from '@/composables/useAuth'
 import { ElConfigProvider } from 'element-plus'
 import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
@@ -55,6 +56,9 @@ const routerViewKey = ref(0)
 
 const { logout, clearCachedTasks } = useAuth()
 const router = useRouter()
+// Background cell-pattern overlay is home-page (Landing) only; other pages
+// keep a solid --color-bg background.
+const route = useRoute()
 
 // Reactive Element Plus locale bound to vue-i18n's current locale.
 const elLocale = computed(() => {
diff --git a/frontend/src/components/report/ReportHeader.vue b/frontend/src/components/report/ReportHeader.vue
index 466311f..fc91233 100644
--- a/frontend/src/components/report/ReportHeader.vue
+++ b/frontend/src/components/report/ReportHeader.vue
@@ -63,19 +63,20 @@ function handleExport() {
   height: 48px;
   background: var(--color-surface);
   border-bottom: 1px solid var(--color-border);
-  display: flex;
+  /* Three equal columns keep the title truly centered regardless of the
+     differing widths of the back button and the export button. */
+  display: grid;
+  grid-template-columns: 1fr 1fr 1fr;
   align-items: center;
-  justify-content: space-between;
   padding: 0 var(--space-4);
   box-sizing: border-box;
 }
 
 .header-left {
-  flex-shrink: 0;
+  justify-self: start;
 }
 
 .header-title {
-  flex: 1;
   min-width: 0;
   font-size: var(--font-size-lg);
   font-weight: var(--font-weight-semibold);
@@ -83,23 +84,28 @@ function handleExport() {
   white-space: nowrap;
   overflow: hidden;
   text-overflow: ellipsis;
+  text-align: center;
 }
 
 .header-actions {
   display: flex;
   align-items: center;
   gap: var(--space-2);
-  flex-shrink: 0;
+  justify-self: end;
 }
 
 @media (max-width: 767px) {
   .report-header {
-    padding: 0 var(--space-2);
+    /* Back to flex-wrap: title drops onto its own centered line instead of
+       being squeezed between the buttons on narrow viewports. */
+    display: flex;
+    flex-wrap: wrap;
+    justify-content: space-between;
     gap: var(--space-2);
+    padding: 0 var(--space-2);
     /* 24.B1 review deferred: at ~320px or 200% font scale the shrink-0
        actions + back button can overflow the single row. Allow the title to
        drop onto its own line instead of clipping at the page edge. */
-    flex-wrap: wrap;
     height: auto;
     min-height: 48px;
     padding-top: 4px;
@@ -107,8 +113,9 @@ function handleExport() {
   }
 
   .header-title {
-    flex-basis: 100%;
     order: 2;
+    flex-basis: 100%;
+    text-align: center;
   }
 
   .report-header .el-button {
diff --git a/frontend/src/views/GeneTablePage.vue b/frontend/src/views/GeneTablePage.vue
index c45f1a7..0bf30a7 100644
--- a/frontend/src/views/GeneTablePage.vue
+++ b/frontend/src/views/GeneTablePage.vue
@@ -316,9 +316,8 @@ onMounted(async () => {
   overflow: hidden;
 }
 
-/* Pull el-table internals above the global cell-pattern overlay and make
-   their surfaces transparent, so the background motif reads through the
-   semi-transparent rows instead of being covered. */
+/* Transparent table internals let the solid page background show through;
+   rows are distinguished by translucent white wash levels. */
 :deep(.el-table),
 :deep(.el-table tr),
 :deep(.el-table__body-wrapper),
@@ -328,19 +327,20 @@ onMounted(async () => {
 :deep(.el-table th.el-table__cell) {
   background: rgba(255, 255, 255, 0.85);
 }
-/* Adjacent rows distinguished by different wash levels — the background
-   pattern shows through both, more muted on the denser row. */
+/* Adjacent rows distinguished by different wash levels — the denser
+   striped row is more opaque, the base row more translucent. */
 :deep(.el-table .el-table__row > td.el-table__cell) {
   background-color: rgba(255, 255, 255, 0.42) !important;
 }
 :deep(.el-table .el-table__row--striped > td.el-table__cell) {
   background-color: rgba(255, 255, 255, 0.7) !important;
 }
-/* Hover: drop the wash so the motif shows clearly. The row outline is
-   drawn with INSET box-shadow on each cell — inset stays inside the cell,
-   so it is NOT painted over by the next row's background (which is what
-   killed the <tr> outline). Vertical cell borders are zeroed on hover so
-   neighbouring cells butt flush and the horizontal lines join seamlessly. */
+/* Hover: drop the wash so the row highlights against the page background.
+   The row outline is drawn with INSET box-shadow on each cell — inset stays
+   inside the cell, so it is NOT painted over by the next row's background
+   (which is what killed the <tr> outline). Vertical cell borders are zeroed
+   on hover so neighbouring cells butt flush and the horizontal lines join
+   seamlessly. */
 :deep(.el-table .el-table__row:hover > td.el-table__cell) {
   background-color: rgba(255, 255, 255, 0.08) !important;
   border-left-width: 0 !important;
diff --git a/frontend/tests/unit/report-mobile-layout.test.js b/frontend/tests/unit/report-mobile-layout.test.js
index d061d85..af33533 100644
--- a/frontend/tests/unit/report-mobile-layout.test.js
+++ b/frontend/tests/unit/report-mobile-layout.test.js
@@ -225,15 +225,27 @@ describe('ReportHeader mobile adaptation (AC3)', () => {
     expect(mobileBlock[1]).toMatch(/\.report-header \.el-button[\s\S]*?min-height:\s*44px/)
   })
 
-  test('title keeps ellipsis and can shrink within the flex header', () => {
+  test('title is centered with ellipsis and can shrink within the grid header', () => {
+    const headerBlock = headerSrc.match(/\.report-header\s*\{([\s\S]*?)\n\}/)
+    expect(headerBlock).not.toBeNull()
+    expect(headerBlock[1]).toMatch(/display:\s*grid;/)
+    expect(headerBlock[1]).toMatch(/grid-template-columns:\s*1fr 1fr 1fr;/)
     const titleBlock = headerSrc.match(/\.header-title\s*\{([\s\S]*?)\n\}/)
     expect(titleBlock).not.toBeNull()
-    expect(titleBlock[1]).toMatch(/flex:\s*1;/)
+    expect(titleBlock[1]).toMatch(/text-align:\s*center;/)
     expect(titleBlock[1]).toMatch(/min-width:\s*0;/)
     expect(titleBlock[1]).toMatch(/overflow:\s*hidden;/)
     expect(titleBlock[1]).toMatch(/text-overflow:\s*ellipsis;/)
   })
 
+  test('mobile (≤767px) title drops onto its own centered line', () => {
+    const mobileBlock = headerSrc.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
+    expect(mobileBlock).not.toBeNull()
+    expect(mobileBlock[1]).toMatch(/\.header-title[\s\S]*?order:\s*2;/)
+    expect(mobileBlock[1]).toMatch(/\.header-title[\s\S]*?flex-basis:\s*100%;/)
+    expect(mobileBlock[1]).toMatch(/\.header-title[\s\S]*?text-align:\s*center;/)
+  })
+
   test('keeps all report-header data-testids intact', () => {
     expect(headerSrc).toContain('data-testid="report-header"')
     expect(headerSrc).toContain('data-testid="report-back-btn"')
```

Context: The `bg-cells` overlay is a fixed, pointer-events-none cell-pattern layer in App.vue (z-index 1, above static page content; data surfaces use z-index 2). The goal: pattern only on the Landing (`/`) route, solid background elsewhere; and the result-page header title truly horizontally centered. ReportPage data surfaces (z-index 2) sit above the pattern — consider whether removing the pattern from non-home pages changes contrast/readability anywhere (e.g., GeneTablePage translucent rows, ReportPage sections, floating panels). Also consider: route name matching, initial load/first paint, SSR absence, viewport widths between 768px and desktop, long task labels, and the transition animation (`mode="out-in"`) interplay with the background layer.
