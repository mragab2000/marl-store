const LOCAL = ["localhost", "127.0.0.1", "[::1]"];

/**
 * MySQL 8 and 9 sign in with caching_sha2_password, which needs the server's public key when
 * MySQL's own connection isn't encrypted. Fetching that key is only safe where nobody can
 * tamper with the traffic: on this machine, or on Railway's private network, which is
 * encrypted by WireGuard. Every other host is left alone.
 */
export function databaseUrl(raw: string) {
  const url = new URL(raw);
  const trusted = LOCAL.includes(url.hostname) || url.hostname.toLowerCase().endsWith(".railway.internal");
  if (trusted && !url.searchParams.has("allowPublicKeyRetrieval")) {
    url.searchParams.set("allowPublicKeyRetrieval", "true");
  }
  return url.toString();
}
