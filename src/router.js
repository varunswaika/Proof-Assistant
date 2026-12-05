import { createRouter, createWebHashHistory } from 'vue-router';
import { isEmbedded, DEMO_PROBLEM } from './demo';

const routes = [
  {
    path: '/',
    name: 'Dashboard',
    component: () => import('./views/Dashboard.vue'),
    // Embedded, the demo opens on a problem rather than the dashboard.
    beforeEnter: () => (isEmbedded() ? `/problem/${DEMO_PROBLEM}` : true),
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
  // Hash routes need no server fallback, so the build works at any path.
  history: createWebHashHistory(),
  routes,
});

export default router;
