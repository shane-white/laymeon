-- LAY-158 / LAY-170: what the Job's Route needs saved.
--
-- user_job_listings.match_report_seen_at: when the Match Report's arrival
-- panel was seen. It plays for a Perfect or Strong report until it's seen,
-- and again for a rerun: a report whose generated_at
-- (analysis_documents.match_analysis.generated_at) is later than this hasn't
-- been seen. Saved with the report so it doesn't replay on another device.
-- Reports that exist now count as seen.
--
-- tailorings.output_taken_at: when the user first took an output (Copy prompt
-- or Download Markdown) with at least one edit. It keeps the Suggestions Stop
-- finished even if Decisions change later. Null until then.

alter table public.user_job_listings
  add column if not exists match_report_seen_at timestamptz;

update public.user_job_listings
  set match_report_seen_at = now()
  where match_report is not null and match_report_seen_at is null;

alter table public.tailorings
  add column if not exists output_taken_at timestamptz;
