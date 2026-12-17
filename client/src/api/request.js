// The only place that calls fetch.
const BASE = import.meta.env.VITE_API_URL;

let token = null;
let onUnauthorized = null;

export const setToken = (t) => { token = t; };
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = Array.isArray(details) ? details : [];
  }
}

function buildUrl(path, query) {
  const params = new URLSearchParams(); // encodes values safely
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return `${BASE}${path}${qs ? `?${qs}` : ''}`;
}

export async function requestWithHeaders(path, { method = 'GET', body, query, signal } = {}) {
  const headers = {};
  const sentToken = token;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;
  const init = { method, headers, signal };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'; // only when there is a body
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(buildUrl(path, query), init);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. Is it running?', 0);
  }

  if (response.status === 204) return { data: null, headers: response.headers };

  let data = null;
  try { data = await response.json(); } catch { data = null; }

  if (!response.ok) {
    // Only react when a token WAS sent and is still the current one.
    if (response.status === 401 && sentToken && sentToken === token && onUnauthorized) onUnauthorized();
    throw new ApiError(data?.error ?? `Request failed (${response.status})`, response.status, data?.details);
  }
  return { data, headers: response.headers };
}

export async function request(path, options) {
  return (await requestWithHeaders(path, options)).data;
}
