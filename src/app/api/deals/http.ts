// Small helpers shared by the /api/deals routes.
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export function json(res: { status: number; body: Record<string, unknown> }): Response {
  return Response.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
}

export type Ctx = { params: Promise<{ id: string }> };
