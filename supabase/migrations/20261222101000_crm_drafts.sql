-- Additive provenance; existing invoices and their status are unchanged.
alter table public.invoices
  add column if not exists crm_job_id text,
  add column if not exists crm_start_date date,
  add column if not exists crm_planned_work text;

create unique index if not exists invoices_owner_crm_job_unique
  on public.invoices (owner_id, crm_job_id) where crm_job_id is not null;

-- Contract for an authorized CRM connector. Only an authenticated owner's
-- confirmed assigned job, with a stable job ID, may be submitted by the connector.
-- This does not read CRM or schedule a poll on its own.
create or replace function public.create_crm_invoice_draft(
  p_job_id text, p_start_date date, p_title text, p_location text, p_planned_work text
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner uuid := auth.uid();
  today date := (now() at time zone 'Europe/Prague')::date;
  result uuid;
  year_prefix text := to_char(today, 'YYYY');
  serial bigint;
  next_number text;
begin
  if owner is null then raise exception 'Authentication required'; end if;
  if nullif(btrim(p_job_id), '') is null or length(p_job_id) > 250
    or nullif(btrim(p_title), '') is null or length(p_title) > 500
    or p_start_date is null or length(coalesce(p_location,'')) > 500
    or length(coalesce(p_planned_work,'')) > 10000 then
    raise exception 'Invalid CRM job';
  end if;
  -- Single draft per job, including hidden/paid invoices; never overwrite it.
  perform pg_advisory_xact_lock(hashtextextended(owner::text || ':invoice-number', 0));
  select id into result from public.invoices
    where owner_id = owner and crm_job_id = btrim(p_job_id);
  if found then return result; end if;
  -- No speculative pre-creation or historical backfill.
  if p_start_date <> today then return null; end if;
  -- Existing manual doc of the same job title requires human reconciliation.
  if exists (select 1 from public.invoices where owner_id = owner
    and lower(btrim(project_title)) = lower(btrim(p_title))) then
    raise exception 'Possible existing invoice; verify before importing';
  end if;

  -- Competing manual invoice insertion can consume the number; retry safely.
  for attempt in 1..5 loop
    select coalesce(max(substring(invoice_number from 5)::bigint),20) + 1
      into serial from public.invoices
      where owner_id = owner and invoice_number ~ ('^' || year_prefix || '[0-9]{1,12}$');
    next_number := year_prefix || lpad(serial::text, greatest(4,length(serial::text)), '0');
    insert into public.invoices (owner_id, invoice_number, issue_date, due_date,
      project_title, project_subtitle, customer_name, customer_address,
      customer_company_id, customer_tax_id, status, total_amount, currency,
      crm_job_id, crm_start_date, crm_planned_work)
    values (owner, next_number, today, today + 21, btrim(p_title), coalesce(p_location,''),
      '3M ENERGY s.r.o.', E'Kaštanová 489/34\n62000 Brno\nČeská republika',
      '14054001', 'CZ14054001', 'draft', 0, 'CZK',
      btrim(p_job_id), p_start_date, nullif(p_planned_work,''))
    on conflict do nothing returning id into result;
    if found then return result; end if;
    select id into result from public.invoices where owner_id=owner and crm_job_id=btrim(p_job_id);
    if found then return result; end if;
  end loop;
  raise exception 'Unable to reserve invoice number; retry later';
end;
$$;
revoke all on function public.create_crm_invoice_draft(text,date,text,text,text) from public, anon;
grant execute on function public.create_crm_invoice_draft(text,date,text,text,text) to authenticated;
