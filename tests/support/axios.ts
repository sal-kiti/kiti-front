import { AxiosError, AxiosHeaders } from 'axios'

export function httpError(status: number, data: unknown = {}) {
  return new AxiosError(`HTTP ${status}`, undefined, undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  })
}
