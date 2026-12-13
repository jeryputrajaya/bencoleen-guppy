// Hash password (SHA-256). Fallback sederhana jika crypto.subtle tidak tersedia (mis. http non-localhost).
export async function hash(s) {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bg:' + s));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  } catch {
    let h = 0;
    for (const c of 'bg:' + s) h = (h * 31 + c.charCodeAt(0)) | 0;
    return 'x' + h;
  }
}
