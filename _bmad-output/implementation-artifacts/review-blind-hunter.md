# Blind Hunter Review — LabDashboard Combined View

You are a blind hunter reviewer. You have NO context about the project, spec, or requirements. You only see the diff below.

**Your job:** Review this code diff for correctness bugs, logic errors, missing edge cases, and potential runtime failures. Be adversarial — try to find what's wrong.

**Focus on:**
- Logic errors (race conditions, incorrect conditionals)
- Missing null/undefined checks
- Template rendering issues
- CSS/layout problems
- Incorrect event handling

**Diff:**

```
diff --git a/frontend/src/components/common/AssemblyLine.vue b/frontend/src/components/common/AssemblyLine.vue
index f278113..7e6dc1b 100644
--- a/frontend/src/components/common/AssemblyLine.vue
+++ b/frontend/src/components/common/AssemblyLine.vue
@@ -1,6 +1,7 @@
 <template>
   <div
     class="assembly-line"
+    :class="{ 'assembly-line--compact': compact }"
     data-testid="assembly-line"
   >
     <div
@@ -74,6 +75,10 @@ const props = defineProps({
     type: String,
     default: null,
   },
+  compact: {
+    type: Boolean,
+    default: false,
+  },
 })

 const STATIONS = [
@@ -224,4 +229,43 @@ function getStationIcon(index) {
   0%, 100% { transform: translateX(-50%) translateY(0); }
   50% { transform: translateX(-50%) translateY(4px); }
 }
+
+/* ---------- compact mode (finished tasks) ---------- */
+.assembly-line--compact .assembly-track {
+  padding: 8px 16px;
+  gap: 4px;
+  min-height: auto;
+}
+
+.assembly-line--compact .station {
+  min-width: 56px;
+  padding: 8px 8px;
+  border-radius: 8px;
+}
+
+.assembly-line--compact .station-icon {
+  font-size: 16px;
+  margin-bottom: 2px;
+}
+
+.assembly-line--compact .station-name {
+  font-size: 11px;
+}
+
+.assembly-line--compact .station-check {
+  width: 16px;
+  height: 16px;
+  font-size: 10px;
+  top: -6px;
+  right: -6px;
+}
+
+.assembly-line--compact .station-arrow {
+  display: none;
+}
+
+.assembly-line--compact .station--done {
+  min-width: 48px;
+  padding: 8px 6px;
+}
 </style>
diff --git a/frontend/src/views/LabDashboard.vue b/frontend/src/views/LabDashboard.vue
index 23636c1..d12c05a 100644
--- a/frontend/src/views/LabDashboard.vue
+++ b/frontend/src/views/LabDashboard.vue
@@ -18,31 +18,24 @@
         <el-empty :description="t('assembly.emptyHint')" />
       </div>
       <template v-else>
-        <el-button
-          v-if="selectedTask?.status === 'finished'"
-          class="view-toggle-btn"
-          data-testid="view-toggle-btn"
-          size="small"
-          round
-          @click="toggleViewMode"
-        >
-          {{ viewMode === 'lab' ? '📊 UMAP' : '🏭 Lab' }}
-        </el-button>
         <div
-          v-if="viewMode === 'lab'"
           class="assembly-line-wrapper"
+          :class="{ 'assembly-line-wrapper--compact': selectedTask?.status === 'finished' }"
         >
           <AssemblyLine
             :task-status="selectedTask?.status ?? null"
             :step-name="selectedTask?.step_name ?? null"
+            :compact="selectedTask?.status === 'finished'"
           />
         </div>
-        <div
-          v-else
-          class="umap-wrapper"
-        >
-          <UmapCanvas :task-id="selectedTask?.task_id || selectedTask?.label" />
-        </div>
+        <transition name="umap-fade">
+          <div
+            v-if="showUmap"
+            class="umap-wrapper"
+          >
+            <UmapCanvas :task-id="selectedTask?.task_id || selectedTask?.label" />
+          </div>
+        </transition>
       </template>
     </div>
```

```
@@ -75,13 +68,10 @@ const { t } = useI18n()
 const loadingTasks = ref(false)
 const toggleLoading = ref({})
 const selectedTaskId = ref(null)
-const viewMode = ref('lab')
+const showUmap = ref(false)
+const skipUmapAnimation = ref(false)
 let currentWsSubId = null

-function toggleViewMode() {
-  viewMode.value = viewMode.value === 'lab' ? 'umap' : 'lab'
-}

 const { currentUser, isLoggedIn, checkAuth } = useAuth()
 const route = useRoute()
 const router = useRouter()
@@ -100,16 +90,41 @@ const selectedTask = computed(() => {
   ) || null
 })

-// Reset viewMode when selected task is no longer finished
-watch(() => selectedTask.value?.status, (newStatus) => {
-  if (newStatus && newStatus !== 'finished') {
-    viewMode.value = 'lab'
+// Control UMAP visibility — animate on first completion, show immediately for already-finished tasks
+watch(selectedTask, (newTask, oldTask) => {
+  if (skipUmapAnimation.value) {
+    skipUmapAnimation.value = false
+    return
+  }
+  if (!newTask) {
+    showUmap.value = false
+    return
+  }
+  if (newTask.status === 'finished') {
+    if (oldTask?.status && oldTask.status !== 'finished') {
+      // Task just completed via WebSocket — animate fade-in
+      nextTick(() => {
+        setTimeout(() => { showUmap.value = true }, 50)
+      })
+    } else if (!oldTask) {
+      // Task was already finished when selected (mount with query, etc.) — show immediately
+      showUmap.value = true
+    }
+    // else: was already finished and visible — no-op
+  } else {
+    showUmap.value = false
   }
 })

 function handleTaskSelect(task) {
   selectedTaskId.value = task ? (task.task_id != null ? task.task_id : task.label) : null
-  viewMode.value = 'lab'
+  if (task?.status === 'finished') {
+    showUmap.value = true
+    skipUmapAnimation.value = true
+  } else {
+    showUmap.value = false
+    skipUmapAnimation.value = false
+  }
 }
```

```
-.view-toggle-btn {
-  position: absolute;
-  top: 16px;
-  right: 16px;
-  z-index: 10;
-}
-
 .assembly-line-wrapper {
   flex: 1;
   display: flex;
   align-items: center;
   justify-content: center;
   padding: 24px;
+  min-height: 0;
+  transition: flex var(--transition-normal), padding var(--transition-normal);
+}
+
+.assembly-line-wrapper--compact {
+  flex: none;
+  padding: 0;
 }

 .umap-wrapper {
   flex: 1;
   display: flex;
+  min-height: 0;
   padding: 16px;
 }

+.umap-fade-enter-active {
+  transition: opacity 0.5s ease;
+}
+
+.umap-fade-enter-from {
+  opacity: 0;
+}
+
 .center-empty {
   display: flex;
   align-items: center;
```

Report findings with file paths and line numbers. Classify each as intent_gap, bad_spec, patch, defer, or reject.
