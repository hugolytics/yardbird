export async function allowed(header,expected) {
  if(!expected || !header?.startsWith('Basic ')) return false;
  let credential;
  try { credential=atob(header.slice(6)); } catch { return false; }
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(credential));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')===expected;
}
export const privateHeaders={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
export const challengeHeaders={...privateHeaders,'WWW-Authenticate':'Basic realm="Pocket Practice", charset="UTF-8"'};
