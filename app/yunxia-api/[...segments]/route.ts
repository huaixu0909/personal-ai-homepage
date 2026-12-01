// The IP-based deployment sends /yunxia-api requests to the frontend container.
const upstream = process.env.YUNXIA_INTERNAL_API_URL ?? "http://127.0.0.1:8002";
const prefix = "/yunxia-api";
const methods = new Map([
  ["/health", "GET"], ["/knowledge/stats", "GET"], ["/chat", "POST"],
  ["/docs", "GET"], ["/openapi.json", "GET"],
]);

async function forward(request: Request, context: RouteContext<"/yunxia-api/[...segments]">) {
  const path = "/" + (await context.params).segments.join("/");
  const method = methods.get(path);
  if (!method) return new Response(null, { status: 404 });
  if (request.method !== method) return new Response(null, { status: 405, headers: { Allow: method } });

  try {
    const response = await fetch(upstream + path, {
      method, cache: "no-store", redirect: "error", signal: request.signal,
      ...(method === "POST" && { headers: { "Content-Type": "application/json" }, body: await request.text() }),
    });
    const headers = {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    };
    if (response.ok && path === "/docs") {
      const html = (await response.text()).replace("/openapi.json", prefix + "/openapi.json");
      return new Response(html, { headers });
    }
    if (response.ok && path === "/openapi.json") {
      const schema = await response.json();
      schema.servers = [{ url: prefix }];
      schema.paths = Object.fromEntries(Object.entries(schema.paths).filter(([route]) => methods.has(route)));
      return Response.json(schema, { headers });
    }
    return new Response(response.body, { status: response.status, headers });
  } catch {
    return Response.json({ detail: "无法连接云霞后端" }, { status: 502 });
  }
}

export { forward as GET, forward as POST };
