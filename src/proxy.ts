import { NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const hostname = request.headers.get("host")?.split(":")[0]?.toLowerCase() ?? "";
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "datafut.cl").toLowerCase();
  let slug = "";

  if (hostname.endsWith(`.${rootDomain}`)) {
    slug = hostname.slice(0, -(rootDomain.length + 1));
  } else if (hostname.endsWith(".localhost")) {
    slug = hostname.slice(0, -".localhost".length);
  }

  if (slug === "www" || slug === "app" || slug === "") slug = "";
  const headers = new Headers(request.headers);
  headers.set("x-datafut-team", slug);
  return await updateSession(new NextRequest(request, { headers }));
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
