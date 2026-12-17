type CloudflareResult = { success?: boolean; errors?: Array<{ message?: string }> };

export async function createTeamDnsRecord(slug: string) {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const zoneId = process.env.CLOUDFLARE_ZONE_ID;
  const target = process.env.TEAM_DNS_TARGET;
  if (!token || !zoneId || !target) {
    throw new Error("Falta configurar CLOUDFLARE_API_TOKEN, CLOUDFLARE_ZONE_ID o TEAM_DNS_TARGET.");
  }
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "datafut.cl").toLowerCase();
  const name = `${slug}.${rootDomain}`;
  const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/dns_records`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "CNAME", name, content: target, ttl: 1, proxied: true, comment: `Datafut team ${slug}` }),
    cache: "no-store",
  });
  const result = await response.json() as CloudflareResult;
  if (!response.ok || !result.success) {
    throw new Error(result.errors?.map((error) => error.message).filter(Boolean).join("; ") || "Cloudflare rechazó la creación del registro DNS.");
  }
}
