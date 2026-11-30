/* security.txt (RFC 9116) com o Canonical no domínio do ambiente (Astro.site, que vem de URL_SITE). */
import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) =>
  new Response([
    "Contact: mailto:seguranca@cluvino.com",
    "Contact: https://github.com/gamascarenhas/cluvino/security/advisories/new",
    "Expires: 2027-11-30T00:00:00.000Z",
    "Preferred-Languages: pt, en",
    `Canonical: ${new URL("/.well-known/security.txt", site)}`,
    "Policy: https://github.com/gamascarenhas/cluvino/blob/main/SECURITY.md",
    "",
  ].join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
