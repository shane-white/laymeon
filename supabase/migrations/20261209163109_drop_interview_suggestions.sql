-- LAY-215: Interview Prep (LAY-119) replaced the old free-text Interview
-- Suggestions, which were shown read-only until a Job's Interview Prep had a
-- result. They're no longer shown, so the old text goes: a Job that had them
-- shows the Interview Prep's Prepare start state instead.

alter table public.user_job_listings
  drop column interview_suggestions;
