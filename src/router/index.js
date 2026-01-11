// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router'
import Login from '../views/Login.vue'
import Dashboard from '../views/Dashboard.vue'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: Login
  },
  {
    path: '/',
    name: 'Dashboard',
    component: Dashboard,
    meta: { requiresAuth: true }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// Navigation guard
router.beforeEach((to, from, next) => {
  // Simple check for authentication - relying on cookie primarily but can use localStorage flag
  // In a real app, you might check a token in store
  // For now, we assume if not on login, we try to go to dashboard. 
  // If backend returns 401/403, axios interceptor will redirect to login.
  next()
})

export default router
