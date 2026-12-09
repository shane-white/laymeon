-- LAY-210: drop the Job's old Match Report columns, the "contract" half of
-- LAY-202. Match Reports now live in public.match_reports, and no code reads
-- these columns any more.
--
-- Every old Match Report that recorded its Resume was already copied into
-- match_reports (checked before writing this). The guard below stops the
-- drop if that's no longer true, rather than losing a report.
do $$
declare
  uncopied integer;
begin
  select count(*) into uncopied
  from public.user_job_listings j
  where j.match_report is not null
    and j.analysis_documents -> 'match_analysis' ->> 'resume_id' is not null
    and exists (
      select 1 from public.documents d
        where d.id::text = j.analysis_documents -> 'match_analysis' ->> 'resume_id'
          and d.user_id = j.user_id
          and d.document_type = 'resume'
    )
    and not exists (
      select 1 from public.match_reports m
        where m.user_job_id = j.id
          and m.resume_document_id::text = j.analysis_documents -> 'match_analysis' ->> 'resume_id'
    );
  if uncopied > 0 then
    raise exception '% Match Reports are not in match_reports yet; copy them before dropping', uncopied;
  end if;
end $$;

alter table public.user_job_listings
  drop column match_report,
  drop column analysis_documents,
  drop column match_report_seen_at,
  drop column match_analysis;
