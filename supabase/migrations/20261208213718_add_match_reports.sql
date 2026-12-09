-- LAY-203: Match Reports in their own table. One per Job and Resume pair, so
-- switching a Job's Resume and back brings the earlier Match Report back.
-- Running one replaces only that pair's. See src/lib/match-report/match-report.ts.
--
-- `report` is the Match Report (src/lib/match-report/schema.ts).
-- `generated_at` is when it was made, kept as text exactly as it was recorded
-- (as tailorings and letter_plans keep `match_report_generated_at`), so the
-- copies those tables hold compare as equal strings.
-- `resume_content_hash` is resumeContentHash() of the Resume when it was made,
-- or null for reports saved before hashes were recorded: those are current if
-- the Resume hasn't changed since `generated_at`.
-- `seen_at` is when the Match Report's arrival panel was shown, or null.
--
-- Expand only: user_job_listings.match_report, analysis_documents and
-- match_report_seen_at stay until a follow-up removes them.

create table public.match_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_job_id uuid not null references public.user_job_listings (id) on delete cascade,
  resume_document_id uuid not null references public.documents (id) on delete cascade,
  version integer not null,
  report jsonb not null,
  generated_at text not null,
  resume_content_hash text,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_job_id, resume_document_id)
);

create index idx_match_reports_user_id on public.match_reports (user_id);
create index idx_match_reports_resume_document_id on public.match_reports (resume_document_id);

alter table public.match_reports enable row level security;

create policy "Users can view own match reports" on public.match_reports
  for select to authenticated using ((select auth.uid()) = user_id);
-- Match Reports can only be written for the user's own Jobs and Resumes.
create policy "Users can insert own match reports" on public.match_reports
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.user_job_listings j
        where j.id = user_job_id and j.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.documents d
        where d.id = resume_document_id
          and d.user_id = (select auth.uid())
          and d.document_type = 'resume'
    )
  );
create policy "Users can update own match reports" on public.match_reports
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.user_job_listings j
        where j.id = user_job_id and j.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.documents d
        where d.id = resume_document_id
          and d.user_id = (select auth.uid())
          and d.document_type = 'resume'
    )
  );
create policy "Users can delete own match reports" on public.match_reports
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Copy every Match Report that recorded its Resume. A report without one
-- can't be tied to a Resume, so the Job offers to run it again instead.
-- The retired free-text analysis (match_analysis) isn't copied.
insert into public.match_reports
  (user_id, user_job_id, resume_document_id, version, report, generated_at, resume_content_hash, seen_at)
select
  j.user_id,
  j.id,
  (j.analysis_documents -> 'match_analysis' ->> 'resume_id')::uuid,
  coalesce((j.match_report ->> 'version')::integer, 1),
  j.match_report,
  j.analysis_documents -> 'match_analysis' ->> 'generated_at',
  j.analysis_documents -> 'match_analysis' ->> 'resume_content_hash',
  j.match_report_seen_at
from public.user_job_listings j
where j.match_report is not null
  and j.analysis_documents -> 'match_analysis' ->> 'resume_id' is not null
  and j.analysis_documents -> 'match_analysis' ->> 'generated_at' is not null
  and exists (
    select 1 from public.documents d
      where d.id::text = j.analysis_documents -> 'match_analysis' ->> 'resume_id'
        and d.user_id = j.user_id
        and d.document_type = 'resume'
  )
on conflict (user_job_id, resume_document_id) do nothing;
