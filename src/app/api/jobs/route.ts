import { createClient } from "@/lib/supabase/server";
import { extractJobFromUrl, extractJobFromText } from "@/lib/ai/extract-job";
import { toJobListingRow } from "@/lib/jobs/listing";
import { matchReportDeps } from "@/lib/match-report/deps";
import { matchReportRatings } from "@/lib/match-report/lifecycle";
import { NextResponse, type NextRequest } from "next/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("user_job_listings")
    .select(
      `
      id,
      status,
      custom_job_title,
      custom_job_company,
      match_analysis,
      match_report_seen_at,
      interview_suggestions,
      notes,
      resume_document_id,
      analysis_documents,
      sort_order,
      created_at,
      interview_preps ( user_job_id ),
      letter_plans ( user_job_id ),
      job_listing:job_listings (
        id,
        url,
        extracted_job_title,
        extracted_company_name,
        location,
        work_arrangement,
        salary,
        seniority_level,
        description
      )
    `,
    )
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .order("sort_order")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // The list carries each Job's Match Report rating, for the Job's Resume; the report is fetched on its own.
  const rated = await matchReportRatings(
    matchReportDeps(supabase, user.id),
    data.map((job) => job.id),
  );
  if (!rated.ok) {
    return NextResponse.json({ error: rated.message, kind: rated.kind }, { status: 500 });
  }

  // The Interview Prep and Letter Plan are fetched on their own; the list only says whether there is one.
  // PostgREST embeds a one-to-one table as an object or null (an array if it can't tell).
  const exists = (embedded: unknown) => (Array.isArray(embedded) ? embedded.length > 0 : !!embedded);
  const jobs = data.map(({ interview_preps, letter_plans, ...job }) => ({
    ...job,
    match_rating: rated.ratings[job.id] ?? null,
    has_interview_prep: exists(interview_preps),
    has_letter_plan: exists(letter_plans),
  }));

  return NextResponse.json(jobs);
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { url, text } = body as { url?: string; text?: string };

  if (!url && !text) {
    return NextResponse.json(
      { error: "Either url or text is required" },
      { status: 400 },
    );
  }

  try {
    const extracted = url
      ? await extractJobFromUrl(url)
      : await extractJobFromText(text!);

    // Insert the job listing
    const { data: jobListing, error: jobError } = await supabase
      .from("job_listings")
      .insert(toJobListingRow(url || null, extracted))
      .select()
      .single();

    if (jobError) {
      return NextResponse.json({ error: jobError.message }, { status: 500 });
    }

    // Link to the user. A trigger puts the new job at the top of their order.
    const { data: userJob, error: linkError } = await supabase
      .from("user_job_listings")
      .insert({
        user_id: user.id,
        job_listing_id: jobListing.id,
        status: "interested",
      })
      .select(
        `
        id,
        status,
        sort_order,
        created_at,
        job_listing:job_listings (
          id,
          url,
          extracted_job_title,
          extracted_company_name,
          location,
          work_arrangement,
          salary,
          seniority_level,
          description
        )
      `,
      )
      .single();

    if (linkError) {
      return NextResponse.json({ error: linkError.message }, { status: 500 });
    }

    return NextResponse.json(userJob, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to process job: ${message}` },
      { status: 500 },
    );
  }
}
