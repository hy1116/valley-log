import { api } from './api'

/** 농장에 맞게 설정된 모드를 브라우저로 내려받고, 설치 ID를 돌려준다. */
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
