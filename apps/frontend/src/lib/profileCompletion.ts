export function safeProfileReturn(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  const url=new URL(value,'https://profile.invalid');
  if(url.origin!=='https://profile.invalid' || /\/(?:account|login|register)\/?$/.test(url.pathname))return '/';
  return url.pathname+url.search+url.hash;
}
export function profileCompletionUrl(path: string, subdomain?: string | null): string {
  const prefix=subdomain && /^[a-z0-9-]+$/.test(subdomain) && path.startsWith(`/${subdomain}/`) ? `/${subdomain}` : '';
  return `${prefix}/account?complete=1&returnTo=${encodeURIComponent(safeProfileReturn(path))}`;
}
