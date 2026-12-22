-- Private, privileged connector entry point. No browser client or anonymous
-- endpoint can execute it or read its schema. Does not grant new access.
alter table public.invoices
  add column if not exists crm_import_source text
    check (crm_import_source in ('calendar', 'email')),
  add column if not exists crm_evidence_ref text;

create schema if not exists invoice_automation;
revoke all on schema invoice_automation from public, anon, authenticated, service_role;

-- Called by the already-authorized administrative database connector after
-- verifying an assigned, confirmed job in the linked calendar or signed email.
-- Each owner is resolved explicitly; no impersonation or session token reuse.
create or replace function invoice_automation.import_crm_draft(p_owner_email text, p_event jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner uuid;
  job text := upper(btrim(p_event->>'job_id'));
  start_day date := (p_event->>'start_date')::date;
  name text := btrim(p_event->>'job_title');
  event_title text := btrim(p_event->>'event_title');
  place text := coalesce(btrim(p_event->>'location'),'');
  work text := coalesce(btrim(p_event->>'planned_work'),'');
  source text := p_event->>'source';
  evidence text := btrim(p_event->>'evidence_ref');
  hint text := translate(lower(btrim(p_event->>'customer_hint')),
    'áčďéěíňóřšťúůýž','acdeeinorstuuyz');
  today date := (now() at time zone 'Europe/Prague')::date;
  result uuid;
  number text;
  year_prefix text := to_char(today,'YYYY');
  serial bigint;
begin
  if current_user <> 'postgres' then raise exception 'Authorized database connector required'; end if;
  select id into strict owner from auth.users where lower(email) = lower(btrim(p_owner_email));

  if job is null or job !~ '^[A-Z0-9]+(-[A-Z0-9]+)+$' or length(job)>80
    or start_day is null or nullif(name,'') is null or length(name)>500
    or event_title is null or length(event_title)>500
    or event_title !~* '^POTVRZENO[[:space:]]'
    or hint is null or length(hint)<3 or length(hint)>100
    or source is null or source not in ('calendar','email')
    or nullif(evidence,'') is null or length(evidence)>500
    or length(place)>500 or length(work)>10000 then
    raise exception 'Missing or invalid confirmed CRM event';
  end if;
  if start_day <> today then return jsonb_build_object('status','not_today'); end if;

  perform pg_advisory_xact_lock(hashtextextended(owner::text || ':invoice-number', 0));

  select id,invoice_number into result,number from public.invoices
    where owner_id=owner and upper(crm_job_id)=job;
  if found then
    return jsonb_build_object('status','exists','invoice_number',number);
  end if;

  -- Be conservative with older/manual invoices that lack a CRM ID. Never
  -- attach an old invoice automatically, even if a customer seems to match.
  if exists (select 1 from public.invoices i where i.owner_id=owner and (
    position(job in upper(concat_ws(' ',i.project_title,i.project_subtitle)))>0
    or position(hint in translate(lower(concat_ws(' ',i.project_title,i.project_subtitle,i.contact_name)),
      'áčďéěíňóřšťúůýž','acdeeinorstuuyz'))>0
  )) then return jsonb_build_object('status','needs_review'); end if;

  for attempt in 1..5 loop
    select coalesce(max(substring(invoice_number from 5)::bigint),20)+1
      into serial from public.invoices
      where owner_id=owner and invoice_number ~ ('^'||year_prefix||'[0-9]{1,12}$');
    number := year_prefix||lpad(serial::text,greatest(4,length(serial::text)),'0');
    insert into public.invoices (owner_id,invoice_number,issue_date,due_date,
      project_title,project_subtitle,customer_name,customer_address,
      customer_company_id,customer_tax_id,status,total_amount,currency,
      crm_job_id,crm_start_date,crm_planned_work,crm_import_source,crm_evidence_ref)
    values (owner,number,today,today+21,name,place,
      '3M ENERGY s.r.o.', E'Kaštanová 489/34\n62000 Brno\nČeská republika',
      '14054001','CZ14054001','draft',0,'CZK',
      job,start_day,nullif(concat_ws(E'\n',event_title,nullif(work,'')),''),source,evidence)
    on conflict do nothing returning id into result;
    if found then
      return jsonb_build_object('status','created','invoice_number',number);
    end if;
    select id,invoice_number into result,number from public.invoices
      where owner_id=owner and upper(crm_job_id)=job;
    if found then
      return jsonb_build_object('status','exists','invoice_number',number);
    end if;
  end loop;
  raise exception 'Unable to reserve invoice number; retry later';
end;
$$;
revoke all on function invoice_automation.import_crm_draft(text,jsonb) from public, anon, authenticated, service_role;
