// El servidor inyecta el token en el HTML; sin él la API no responde.
const TOKEN = document.querySelector('meta[name="guionizer-token"]')?.content ?? '';

export class ApiError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request(method, url, body, headers = {}) {
  const isRaw = body instanceof Blob;
  const res = await fetch(url, {
    method,
    headers: { 'x-guionizer-token': TOKEN, ...(body && !isRaw ? { 'content-type': 'application/json' } : {}), ...headers },
    body: isRaw ? body : body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'Algo salió mal', data.code, res.status);
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body = {}) => request('POST', url, body),
  patch: (url, body) => request('PATCH', url, body),
  del: (url) => request('DELETE', url),
  upload: (file, lang) =>
    request('POST', `/api/jobs?lang=${lang}`, file, {
      'content-type': 'application/octet-stream',
      'x-file-name': encodeURIComponent(file.name),
    }),
  // EventSource no manda encabezados: el token va en la URL
  events: (jobId) => new EventSource(`/api/jobs/${jobId}/events?token=${TOKEN}`),
  // Mientras la pestaña viva, el servidor sabe que alguien lo usa
  presence: () => new EventSource(`/api/presence?token=${TOKEN}`),
};
