-- LAY-181: cover letters are only Source material for the Career Story. A Job
-- never uses one, and a cover letter is never the Default document.

alter table public.user_job_listings
  drop column cover_letter_document_id;

update public.documents
  set is_default = false, updated_at = now()
  where document_type = 'cover_letter' and is_default;

-- Only a resume can be the default.
alter table public.documents
  add constraint documents_cover_letter_not_default_check
    check (document_type <> 'cover_letter' or not is_default);

-- Same as before, but only resumes can be made the default.
create or replace function public.set_default_document(doc_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target public.documents%rowtype;
begin
  select * into target
    from public.documents
    where id = doc_id
      and user_id = (select auth.uid())
      and source = 'uploaded'
      and document_type = 'resume'
      and deleted_at is null;

  if not found then
    raise exception 'Document not found' using errcode = 'P0002';
  end if;

  update public.documents
    set is_default = false, updated_at = now()
    where user_id = target.user_id
      and document_type = target.document_type
      and source = 'uploaded'
      and deleted_at is null
      and is_default
      and id <> target.id;

  update public.documents
    set is_default = true, updated_at = now()
    where id = target.id;
end;
$$;

-- Same as before, but only a resume is ever promoted to default.
create or replace function public.delete_document(doc_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target public.documents%rowtype;
begin
  select * into target
    from public.documents
    where id = doc_id
      and user_id = (select auth.uid())
      and deleted_at is null;

  if not found then
    raise exception 'Document not found' using errcode = 'P0002';
  end if;

  update public.documents
    set deleted_at = now(), is_default = false, updated_at = now()
    where id = target.id;

  if target.is_default and target.document_type = 'resume' then
    update public.documents
      set is_default = true, updated_at = now()
      where id = (
        select id from public.documents
          where user_id = target.user_id
            and document_type = 'resume'
            and source = 'uploaded'
            and deleted_at is null
          order by created_at desc
          limit 1
      );
  end if;
end;
$$;
