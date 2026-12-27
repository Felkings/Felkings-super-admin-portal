// What the mock endpoints share: logins, lists, exports and safe retries.
import { HttpResponse, http } from "msw";
import { baseUrl } from "@/api/client";
import type { User } from "@/auth";

export const json = HttpResponse.json;
export const problem = (status: number, code: string, message: string) =>
  json({ code, message }, { status });
export const missing = () => problem(404, "not_found", "This record doesn't exist.");

const cell = (value: unknown) =>
  `"${(typeof value === "object" ? JSON.stringify(value) : String(value)).replaceAll('"', '""')}"`;

/** An export. The PDF is one page that only says it's a sample. */
export function file(format: string, rows: object[]) {
  if (format === "csv") {
    const heads = Object.keys(rows[0] ?? {});
    const lines = rows.map((row) =>
      heads.map((head) => cell((row as Record<string, unknown>)[head] ?? "")).join(","),
    );
    return new HttpResponse([heads.join(","), ...lines].join("\r\n"), {
      headers: { "Content-Type": "text/csv" },
    });
  }
  const text = `BT /F1 18 Tf 72 760 Td (Felkings sample export: ${rows.length} rows) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${text.length}>>stream
${text}
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF`;
  return new HttpResponse(pdf, { headers: { "Content-Type": "application/pdf" } });
}

export type Tools = ReturnType<typeof createTools>;

export function createTools(account: (request: Request) => User | undefined) {
  /** Replies already sent, by idempotency key. */
  const replies = new Map<string, unknown>();

  /** Refuses requests without a login, and those only a super admin may make. */
  function guard(request: Request, adminOnly = false) {
    const user = account(request);
    if (!user) return problem(401, "session_expired", "Log in again.");
    if (adminOnly && user.role !== "super_admin") {
      return problem(403, "forbidden", "Super admin access required.");
    }
  }
  const isAdmin = (request: Request) => account(request)?.role === "super_admin";

  /** A list endpoint: filters, then one page. */
  function list<Item>(
    path: string,
    items: () => Item[],
    keep: (item: Item, param: (name: string) => string) => boolean,
    show: (item: Item, admin: boolean) => object = (item) => item as object,
    adminOnly = false,
  ) {
    return http.get(`${baseUrl}/admin/${path}`, ({ request }) => {
      const refused = guard(request, adminOnly);
      if (refused) return refused;
      const { searchParams } = new URL(request.url);
      const found = items().filter((item) => keep(item, (name) => searchParams.get(name) ?? ""));
      const format = searchParams.get("format");
      if (format) return file(format, found as object[]);
      const start = Number(searchParams.get("cursor") ?? 0);
      const end = start + Number(searchParams.get("limit") ?? 25);
      return json({
        total: found.length,
        items: found.slice(start, end).map((item) => show(item, isAdmin(request))),
        ...(end < found.length && { nextCursor: String(end) }),
      });
    });
  }

  const is = (wanted: string, value: string) => !wanted || wanted === value;
  const has = (search: string, ...fields: (string | null | undefined)[]) => {
    const text = search.trim().toLowerCase();
    const digits = text.replace(/[\s+-]/g, "").replace(/^(233|0)(?=\d)/, "");
    return (
      !text ||
      fields.some(
        (field) =>
          field?.toLowerCase().includes(text) ||
          (/^\d{4,}$/.test(digits) && field?.startsWith("+") && field.includes(digits)),
      )
    );
  };
  const within = (departsAt: string, from: string, to: string) =>
    (!from || departsAt.slice(0, 10) >= from) && (!to || departsAt.slice(0, 10) <= to);

  /** Answers a repeated key with the first reply, and does the work only once. */
  async function once(request: Request, run: () => Promise<Response> | Response) {
    const key = request.headers.get("Idempotency-Key");
    if (!key) return problem(400, "idempotency_key_missing", "Send an Idempotency-Key.");
    if (replies.has(key)) return json(replies.get(key) as object);
    const reply = await run();
    if (reply.ok) replies.set(key, await reply.clone().json());
    return reply;
  }

  return { account, guard, isAdmin, list, is, has, within, replies, once };
}
