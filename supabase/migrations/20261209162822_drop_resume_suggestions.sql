-- LAY-109: the Tailoring view replaced the old free-text Resume Suggestions
-- (LAY-104), and no code reads or writes this column any more, so the old
-- suggestion text goes. The old analysis_documents column that could also
-- hold a resume_suggestions entry was already dropped in LAY-210.

alter table public.user_job_listings
  drop column resume_suggestions;
