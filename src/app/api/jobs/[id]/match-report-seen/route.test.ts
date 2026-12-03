import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

type Row = {
  id: string;
  user_id: string;
  deleted_at: string | null;
  analysis_documents: { match_analysis?: { generated_at?: string } } | null;
  match_report_seen_at: string | null;
};

const GENERATED_AT = "2026-12-03T10:00:00.000Z";
let rows: Row[];

/** Reads a column, or a JSON path such as `analysis_documents->match_analysis->>generated_at`. */
function read(row: Row, column: string): unknown {
  const [first, ...path] = column.split(/->>?/);
  return path.reduce<unknown>((v, key) => (v as Record<string, unknown> | null | undefined)?.[key], row[first as keyof Row]);
}

/** An in-memory `user_job_listings` table with the update chain the route uses. */
function memoryClient(user: { id: string } | null) {
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    from: (table: string) => {
      expect(table).toBe("user_job_listings");
      return {
        update: (values: Partial<Row>) => {
          const filters: ((row: Row) => boolean)[] = [];
          const chain = {
            eq: (column: string, value: unknown) => (filters.push((r) => read(r, column) === value), chain),
            is: (column: string, value: unknown) => (filters.push((r) => read(r, column) === value), chain),
            select: () => chain,
            maybeSingle: async () => {
              const match = rows.find((r) => filters.every((f) => f(r)));
              if (match) Object.assign(match, values);
              return { data: match ? { match_report_seen_at: match.match_report_seen_at } : null, error: null };
            },
          };
          return chain;
        },
      };
    },
  };
}

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue(memoryClient(user) as never);
}

const params = (id = "job-1") => ({ params: Promise.resolve({ id }) });
const post = (body: unknown) =>
  new NextRequest("http://localhost/api/jobs/job-1/match-report-seen", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  rows = [
    {
      id: "job-1",
      user_id: "u1",
      deleted_at: null,
      analysis_documents: { match_analysis: { generated_at: GENERATED_AT } },
      match_report_seen_at: null,
    },
  ];
  signIn({ id: "u1" });
});

describe("POST /api/jobs/[id]/match-report-seen", () => {
  it("records that the Match Report's arrival panel was seen", async () => {
    const res = await POST(post({ generatedAt: GENERATED_AT }), params());
    expect(res.status).toBe(200);
    const { match_report_seen_at } = await res.json();
    expect(Date.parse(match_report_seen_at)).toBeGreaterThan(Date.parse(GENERATED_AT));
    expect(rows[0].match_report_seen_at).toBe(match_report_seen_at);
  });

  it("doesn't mark a newer run seen than the one shown", async () => {
    rows[0].analysis_documents = { match_analysis: { generated_at: "2026-12-03T11:00:00.000Z" } };
    const res = await POST(post({ generatedAt: GENERATED_AT }), params());
    expect(res.status).toBe(409);
    expect(rows[0].match_report_seen_at).toBeNull();
  });

  it("only marks the user's own Job", async () => {
    signIn({ id: "someone-else" });
    expect((await POST(post({ generatedAt: GENERATED_AT }), params())).status).toBe(409);
    expect(rows[0].match_report_seen_at).toBeNull();
  });

  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await POST(post({ generatedAt: GENERATED_AT }), params())).status).toBe(401);
  });

  it("needs the run that was shown", async () => {
    expect((await POST(post({}), params())).status).toBe(400);
    expect((await POST(post("not json"), params())).status).toBe(400);
  });
});
