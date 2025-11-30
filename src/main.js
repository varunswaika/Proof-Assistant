import { createApp } from 'vue'
import { createPinia } from 'pinia';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import App from './App.vue';
import router from './router';
import { useConfigStore } from './stores/config';
import { useAuthStore } from './stores/auth';
import { useProofStore } from './stores/proof';
import { useSyncStore } from './stores/sync';
import { useProblemStore } from './stores/problem';
import './fontawesome';
import './global.scss';
import 'katex/dist/katex.min.css';

const app = createApp(App);

app.component('font-awesome-icon', FontAwesomeIcon);
app.use(createPinia());
app.use(router);

// Initialize stores in correct order
const configStore = useConfigStore();
const authStore = useAuthStore();
const proofStore = useProofStore();
const syncStore = useSyncStore();
const problemStore = useProblemStore();

// 1. Load config and apply CSS variables
await configStore.fetchConfig();

// 2. Fetch problems from problems.json
await problemStore.fetchProblems();

// 3. Initialize auth store (restore session from localStorage)
authStore.initialize();

// 4. Initialize proof store (load data from localStorage)
proofStore.initialize();

// 5. Initialize sync store (setup listeners and load queue)
syncStore.initialize();

console.log('[App] All stores initialized');

app.mount('#app');
