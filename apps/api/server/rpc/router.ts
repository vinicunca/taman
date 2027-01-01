import { createRouter } from './base.ts';
import { menuRouter } from './procedures/menu.ts';
import { todoRouter } from './procedures/todo.ts';

export const router = createRouter({
  menu: menuRouter,
  todo: todoRouter,
});

export type Router = typeof router;
