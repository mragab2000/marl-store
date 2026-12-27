/**
 * MySQL 8's default login method needs the server's public key when the connection isn't
 * encrypted. Fetching it is only safe on this machine, so remote hosts are left alone.
 */
export function databaseUrl(raw: string) {
  const url = new URL(raw);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (local && !url.searchParams.has("allowPublicKeyRetrieval")) {
    url.searchParams.set("allowPublicKeyRetrieval", "true");
  }
  return url.toString();
}
