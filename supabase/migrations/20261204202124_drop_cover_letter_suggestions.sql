-- LAY-188: the Letter Plan replaces the old Cover Letter suggestions, so the
-- stored suggestions go. Uploaded Cover letter Documents are untouched.

alter table public.user_job_listings
  drop column cover_letter_suggestions;
