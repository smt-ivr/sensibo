import yemotHandler from './yemot.js';
import apiHandler from './api.js';
import adminPage from './admin.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // ניתוב לשלוחת ימות המשיח תחת /sensibo/yemot
    if (url.pathname.startsWith('/sensibo/yemot')) {
      return await yemotHandler(request, env);
    }

    // ניתוב ל-API הכללי תחת /sensibo/api
    if (url.pathname.startsWith('/sensibo/api')) {
      return await apiHandler(request, env);
    }

    // דף הניהול
    if (url.pathname === '/sensibo' || url.pathname === '/sensibo/' || url.pathname.startsWith('/sensibo/admin')) {
      return adminPage();
    }

    return new Response('Not Found', { status: 404 });
  }
};
