alter table public.invoices
  add column if not exists hidden_at timestamptz,
  add column if not exists sent_at timestamptz,
  add column if not exists google_drive_file_id text,
  add column if not exists gmail_draft_id text,
  add column if not exists gmail_message_key text,
  add column if not exists google_account text;
