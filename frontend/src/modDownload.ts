import { api } from './api'

/** Triggers a browser download of the farm's preconfigured mod; returns its install id. */
export async function downloadMod(token: string): Promise<string | null> {
  const { blob, installId } = await api.downloadModPackage(token)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'ValleyLog.zip'
  link.click()
  URL.revokeObjectURL(url)
  return installId
}
