import { request } from './request.js';

const url = (id) => `/authors/${encodeURIComponent(id)}`;

export const listAuthors = (signal) => request('/authors', { signal });
export const createAuthor = (body) => request('/authors', { method: 'POST', body });
export const updateAuthor = (id, body) => request(url(id), { method: 'PATCH', body });
export const deleteAuthor = (id) => request(url(id), { method: 'DELETE' });
