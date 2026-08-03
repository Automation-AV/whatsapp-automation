import { auth } from './firebaseClient'

export async function postJson(
  path: string,
  payload: unknown,
  options: { signal?: AbortSignal } = {},
) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required')
  const idToken = await user.getIdToken()
  const baseUrl = process.env.NEXT_PUBLIC_FUNCTIONS_BASE_URL || ''
  const response = await fetch(`${baseUrl}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(payload),
    signal: options.signal,
  })
  if (!response.ok) throw new Error((await response.text()) || 'Request failed')
  return response.json()
}
