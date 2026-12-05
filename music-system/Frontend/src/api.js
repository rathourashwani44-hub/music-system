// Thin fetch wrapper. Auth lives in an httpOnly cookie, so every call sends credentials.

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || ''
).replace(/\/$/, '');

// Auth token: the httpOnly cookie is blocked on many phones (cross-site cookies, Vercel -> Render),
// so the JWT is also kept here and sent as "Authorization: Bearer ...".
const TOKEN_KEY = 'ms_token';
export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
};
export const setToken = (t) => {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ }
};

export const mediaUrl = (path) => {
  if (!path) return '';

  // Already an absolute URL
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
};

// <audio> cannot send headers, so the stream URL carries the token in the query string.
export const streamUrl = (path) => {
  const url = mediaUrl(path);
  const t = getToken();
  return t ? `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(t)}` : url;
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const listeners = new Set();
export const onUnauthorized = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    
    
    res = await fetch(`${API_BASE_URL}/api${path}`, {
  method,
  headers,
  body: payload,
  credentials: 'include'
});
  } catch {
    throw new ApiError('Cannot reach the server. If it was idle, wait ~30 seconds and try again.', 0);
  }

  const data = res.headers.get('content-type')?.includes('json')
    ? await res.json()
    : null;

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      setToken('');
      listeners.forEach((fn) => fn());
    }

    throw new ApiError(data?.message || `Request failed (${res.status})`, res.status);
  }

  return data;
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
  postForm: (p, form) => request(p, { method: 'POST', form }),
  putForm: (p, form) => request(p, { method: 'PUT', form }),

  upload(path, form, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      // xhr.open('POST', `/api${path}`);
      xhr.open('POST', `${API_BASE_URL}/api${path}`);
      xhr.withCredentials = true;
      const token = getToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.timeout = 10 * 60 * 1000;
      xhr.ontimeout = () => reject(new ApiError('Upload timed out. Try a smaller file or a better connection.', 0));
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
      xhr.onerror = () => reject(new ApiError('Upload failed. Check your connection (the server may be waking up – try again).', 0));
      xhr.onload = () => {
        let data = null;
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          /* non-json */
        }
        if (xhr.status === 401) { setToken(''); listeners.forEach((fn) => fn()); }
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new ApiError(data?.message || `Upload failed (${xhr.status})`, xhr.status));
      };
      xhr.send(form);
    });
  },
};

export const fmtTime = (s) => {
  if (!s || !isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

export const timeAgo = (date) => {
  const sec = Math.floor((Date.now() - new Date(date)) / 1000);
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const d = Math.floor(hr / 24);
  if (d < 30) return `${d} day${d > 1 ? 's' : ''} ago`;
  return `${Math.floor(d / 30)} mo ago`;
};
