/** Strip control characters, collapse spaces, keep at most 30 characters. */
export function cleanName(raw: string | undefined): string {
  return (raw ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30)
}
/** First name only: "Dan Cooper" -> "Dan". */
export const firstName = (raw: string | undefined) => cleanName(raw).split(' ')[0] ?? ''
export const greet = (raw: string | undefined) => {
  const n = firstName(raw)
  return n ? `Hey ${n}` : 'Hey there'
}
