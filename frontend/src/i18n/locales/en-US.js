/**
 * English (en-US) locale messages
 *
 * Spec 1A (NavHeader pilot) + spec 1B-1 (/try page batch migration).
 *
 * Conventions:
 *   - Title Case for buttons/labels ("Submit Task").
 *   - Sentence case for status hints ("Loading...").
 *   - `common.*` for terms shared across multiple namespaces
 *     (e.g. visibility labels) — single source of truth.
 */
export default {
  common: {
    language: 'Language',
    private: 'Private',
    public: 'Public',
    submit: 'Submit',
    cancel: 'Cancel',
    confirm: 'Confirm',
    loading: 'Loading...',
  },
  nav: {
    back: 'Back',
    logout: 'Logout',
    login: 'Login',
  },
  task: {
    // List / sidebar
    list: {
      submitNew: 'Submit New Task',
      empty: 'No tasks',
      loading: 'Loading...',
    },
    // Form (TaskForm.vue)
    form: {
      title: 'Submit New Task',
      sectionUpload: 'Upload Files',
      sectionParameters: 'Task Parameters',
      sectionVisibility: 'Visibility',
      h5adTitle: 'H5AD File',
      fastaTitle: 'FASTA File',
      organLabel: 'Organ Type',
      organPlaceholder: 'Please select organ type',
      speciesLabel: 'Reference Species',
      speciesPlaceholder: 'Please select reference species (at least 1)',
      clusterKeyLabel: 'Cluster Key',
      clusterKeyPlaceholder: 'leiden',
      labelLabel: 'Task Label',
      labelPlaceholder: 'Please enter a unique label',
      visibilityLabel: 'Visibility:',
      cancel: 'Cancel',
      submit: 'Submit Task',
      publicHint: 'Tasks submitted while not logged in are public and can be submitted without signing in.',
      // Validation rules
      organRequired: 'Please select organ type',
      speciesRequired: 'Please select at least one reference species',
      labelRequired: 'Please enter task label',
      labelEmpty: 'Please enter a task label',
      labelValidateFailed: 'Failed to validate label',
      // Confirm dialog (private → public)
      // Semantics: `confirmQuestion` is the user-facing yes/no question
      // shown in the dialog body; `confirmStatement` is the explanatory
      // title above it. These names track the *role* of each string,
      // not the original Chinese word order, so future readers know
      // which slot each one fills in ElMessageBox.confirm(body, title).
      confirmQuestion: 'Switch to public?',
      confirmStatement: 'This task will be visible to everyone',
      confirmOk: 'Confirm',
      confirmCancel: 'Cancel',
    },
    // Detail (TaskDetail.vue)
    detail: {
      title: 'Task Details',
      empty: 'No task selected',
      labelLabel: 'Label',
      submitTimeLabel: 'Submitted At',
      organLabel: 'Organ',
      speciesLabel: 'Species',
      browseButton: 'Browse Results',
      downloadResult: 'Download xener_result',
      visibilityLabel: 'Visibility:',
    },
    // Status messages (success / error)
    status: {
      submitted: 'Task submitted successfully',
      purged: 'Old tasks have been automatically cleaned up, new task submitted successfully',
    },
    error: {
      loadTaskList: 'Failed to load task list. Please try again later.',
      loadConfig: 'Failed to load config options',
      quotaExceeded: 'You have reached the task limit (10). Please delete some tasks before submitting a new one.',
      submitGeneric: 'Failed to submit task',
      uploadH5adMissing: 'Please upload h5ad file',
      uploadFastaMissing: 'Please upload fasta file',
      authRequired: 'Please log in first',
      noPermission: 'You do not have permission for this action',
      taskNotFound: 'Task not found',
      badRequest: 'Invalid request parameters',
      networkError: 'Network error, please try again later',
    },
  },
  assembly: {
    emptyHint: 'Submit a task to start analysis',
  },
}
