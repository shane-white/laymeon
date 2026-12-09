-- LAY-206: a Letter Plan remembers which Resume its Match Report was for, so a
-- Resume switch makes it an Earlier version with its own reason ("made from
-- another Resume's Match Report"), and switching back clears it. See
-- src/lib/letter-plan/earlier-version.ts.
--
-- Null for plans whose Resume isn't known: those can only tell that the
-- Match Report changed (by match_report_generated_at), as before.
-- Additive: existing rows still load.

alter table public.letter_plans
  add column match_report_resume_id uuid references public.documents (id) on delete set null;

create index idx_letter_plans_match_report_resume_id on public.letter_plans (match_report_resume_id);

-- Fill it in for existing plans from the Match Report they were made from:
-- the match_reports row of the same Job made at the same time.
update public.letter_plans lp
set match_report_resume_id = mr.resume_document_id
from public.match_reports mr
where mr.user_job_id = lp.user_job_id
  and mr.generated_at = lp.match_report_generated_at
  and lp.match_report_resume_id is null;
