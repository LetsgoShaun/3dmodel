import { createRouter, createWebHashHistory } from 'vue-router'
import BigScreen from '@/pages/BigScreen.vue'
import AddStation from '@/pages/addPages/index.vue'

const routes = [
  {
    path: '/',
    redirect: '/bigscreen'
  },
  {
    path: '/bigscreen',
    name: 'BigScreen',
    component: BigScreen
  },
  {
    path: '/add',
    name: 'AddStation',
    component: AddStation
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
