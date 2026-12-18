export function origin(url) {
  const endpoint = new URL(url)
  const local = ['127.0.0.1', '[::1]'].includes(endpoint.hostname)
  if (endpoint.username || endpoint.password || endpoint.pathname !== '/' || endpoint.search ||
      endpoint.hash || !(endpoint.protocol === 'https:' || (local && endpoint.protocol === 'http:'))) {
    throw new Error('Expected an HTTPS origin or loopback HTTP')
  }
  return endpoint.origin
}

export async function request(url, options, limit = 65536, timeout = 8000) {
  const response = await fetch(url, {
    ...options, redirect: 'error', credentials: 'omit', cache: 'no-store',
    signal: AbortSignal.timeout(timeout)
  })
  if (!response.ok || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel()
    throw new Error('Upstream rejected or oversized response (' + response.status + ')')
  }
  const parts = []
  let size = 0
  if (response.body) {
    for await (const part of response.body) {
      size += part.byteLength
      if (size > limit) throw new Error('Response too large')
      parts.push(part)
    }
  }
  return new Blob(parts, { type: response.headers.get('content-type') ?? '' })
}

export async function json(url, options, timeout) {
  return JSON.parse(await (await request(url, options, 65536, timeout)).text())
}
