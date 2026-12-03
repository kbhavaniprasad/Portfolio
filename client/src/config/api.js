// APP_API_URL is explicitly exposed by vite.config.js; empty means same-origin
// (the Vite dev proxy handles /api locally).
const API_URL = (import.meta.env.APP_API_URL || '').replace(/\/+$/, '');

export default API_URL;
