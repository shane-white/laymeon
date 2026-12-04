-- LAY-189: Letter Plans. One per Job: what the user decides its cover letter
-- will say, and the Draft written from it. See src/lib/letter-plan/letter-plan.ts
-- for the shape of each jsonb column.
--
-- `highlights` is the chosen Career Story items, each with a copy of the item
-- (its prompt line and a hash of it) and of the Match Report Requirement it
-- proves, as they were when chosen. `pending_highlights` is Example Works added
-- from the plan that aren't Career Story items until the Rebuild finishes.
-- `suggestions` holds what Lay Me On suggested (Highlight candidates, reasons
-- for Why this company, Angles), so they aren't written again on every visit.
-- `draft` is the Draft, or null: its text, Tone, Length, a key of the plan it
-- was written from, and whether the user edited it.
--
-- `match_report_generated_at` is the Match Report's
-- analysis_documents.match_analysis.generated_at, kept as text so it compares
-- as an equal string (as on tailorings). When it differs from the Job's now,
-- the plan is an Earlier version.
--
-- Each part is saved on its own, conditional on `updated_at`, so a save to one
-- part never loses a change another request made to another part.

create table public.letter_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_job_id uuid not null unique references public.user_job_listings (id) on delete cascade,
  version integer not null,
  match_report_generated_at text not null,
  highlights jsonb not null default '[]'::jsonb,
  pending_highlights jsonb not null default '[]'::jsonb,
  why_this_company text,
  angle text,
  suggestions jsonb not null default '{}'::jsonb,
  draft jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_letter_plans_user_id on public.letter_plans (user_id);

alter table public.letter_plans enable row level security;

create policy "Users can view own letter plans" on public.letter_plans
  for select to authenticated using ((select auth.uid()) = user_id);
-- Letter Plans can only be written for the user's own Jobs.
create policy "Users can insert own letter plans" on public.letter_plans
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.user_job_listings j
        where j.id = user_job_id and j.user_id = (select auth.uid())
    )
  );
create policy "Users can update own letter plans" on public.letter_plans
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.user_job_listings j
        where j.id = user_job_id and j.user_id = (select auth.uid())
    )
  );
create policy "Users can delete own letter plans" on public.letter_plans
  for delete to authenticated using ((select auth.uid()) = user_id);
