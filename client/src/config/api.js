const defaultApiUrl = import.meta.env.DEV ? '' : 'https://portfolio-61qv.onrender.com';

const API_URL = (import.meta.env.APP_API_URL || defaultApiUrl).replace(/\/+$/, '');

export default API_URL;
