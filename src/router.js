import { createRouter, createWebHistory } from 'vue-router';

const routes = [
  {
    path: '/',
    name: 'Dashboard',
    component: () => import('./views/Dashboard.vue'),
  },
  {
    path: '/problem/:id',
    name: 'Problem',
    component: () => import('./views/Proof.vue'),
    props: true,
  },
  {
    path: '/proof/:problemId/print',
    name: 'ProofPrint',
    component: () => import('./views/ProofPrint.vue'),
  },
  {
    path: '/custom-proof/:theory/:proofName/print',
    name: 'CustomProofPrint',
    component: () => import('./views/ProofPrint.vue'),
  },
  {
    path: '/playground',
    name: 'Playground',
    component: () => import('./views/Playground.vue'),
  },
  {
    path: '/setup',
    name: 'Setup',
    component: () => import('./views/Setup.vue'),
  }
];

const router = createRouter({
  // Use base URL from Vite build config (set via BASE_PATH env var)
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

export default router;
