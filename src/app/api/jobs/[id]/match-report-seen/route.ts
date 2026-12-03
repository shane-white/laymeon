import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";

type Params = { params: Promise<{ id: string }> };

/** The run whose arrival panel was shown: its `generated_at`. */
const SeenBody = z.object({ generatedAt: z.string().min(1) });

/**
 * Records that the Match Report's arrival panel was shown, so it doesn't play
 * again on any device. Only the run that was shown is marked: if the report
 * was run again since, its newer run still plays (409).
 */
export async function POST(request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const parsed = await requestBody(request, SeenBody);
  if (!parsed.ok) return parsed.response;
  const { id } = await params;

  const { data, error } = await supabase
    .from("user_job_listings")
    .update({ match_report_seen_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .eq("analysis_documents->match_analysis->>generated_at", parsed.body.generatedAt)
    .select("match_report_seen_at")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "The Match Report has changed since it was shown." }, { status: 409 });
  return NextResponse.json(data);
}
