import { request, requestWithHeaders } from './request.js';

const url = (id) => `/books/${encodeURIComponent(id)}`;

export async function listBooks(params, signal) {
  const { data, headers } = await requestWithHeaders('/books', { query: params, signal });
  return { books: data, total: Number(headers.get('X-Total-Count') ?? 0) };
}
export const getStats = (signal) => request('/stats', { signal });
export const createBook = (body) => request('/books', { method: 'POST', body });
export const replaceBook = (id, body) => request(url(id), { method: 'PUT', body });
export const patchBook = (id, body) => request(url(id), { method: 'PATCH', body });
export const deleteBook = (id) => request(url(id), { method: 'DELETE' });
