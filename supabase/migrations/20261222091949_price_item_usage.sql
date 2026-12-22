-- Personal, owner-scoped usage counters. Existing invoices and prices remain unchanged.
create table public.price_item_usage (
  owner_id uuid not null references auth.users(id) on delete cascade,
  price_item_id text not null check (char_length(price_item_id) between 1 and 100),
  usage_count bigint not null default 0 check (usage_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (owner_id, price_item_id)
);
alter table public.price_item_usage enable row level security;
revoke all on public.price_item_usage from anon, authenticated;
grant select, insert, update on public.price_item_usage to authenticated;
create policy "Read own price usage" on public.price_item_usage
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Insert own price usage" on public.price_item_usage
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Update own price usage" on public.price_item_usage
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- Exact historical description matches give an initial ranking, counting each line
-- once; older button clicks were not recorded. Future counts are actual add clicks.
with catalog(id, description) as (values
    ('fve-nzu-light', 'Kompletní elektromontáž NZÚ LIGHT střídače s napojením na bojler / přímotop / podlahové vytápění'),
    ('fve-1f-bez-baterie', 'Kompletní elektromontáž 1F střídače bez baterie'),
    ('fve-1f-baterie', 'Kompletní elektromontáž 1F střídače + baterie'),
    ('fve-3f-bez-baterie', 'Kompletní elektromontáž 3F střídače bez baterie'),
    ('fve-3f-baterie', 'Kompletní elektromontáž 3F střídače + baterie'),
    ('backup', 'Cena za elektromontáž backupu (hybrid, fullbackup, 3× záložní zásuvka u technologie)'),
    ('uprava-emr-distribuce', 'Cena za úpravu EMR podle podmínek distribuce (nepočítá se při vymístění nebo rekonstrukci EMR)'),
    ('bezdratove-hdo', 'Cena za elektromontáž bezdrátového setu HDO'),
    ('stop-tlacitko', 'Cena za elektromontáž STOP tlačítka'),
    ('hop-svorkovnice', 'HOP svorkovnice – montáž a zapojení'),
    ('novy-string', 'Zapojení nového stringu při rozšíření – dotažení kabelů, instalace rozvaděče'),
    ('rozsireni-baterie-5', 'Instalace baterií při rozšíření do 5 kWh'),
    ('rozsireni-baterie-10', 'Instalace baterií při rozšíření do 10 kWh'),
    ('combiner-box', 'Instalace combiner boxu k bateriím (standardní BDU / busbar)'),
    ('rekonstrukce-emr', 'Rekonstrukce EMR'),
    ('vymisteni-emr-4', 'Vymístění EMR – kabelová trasa v liště do 4 m'),
    ('vymisteni-emr-12', 'Vymístění EMR – kabelová trasa v liště do 12 m'),
    ('vymisteni-emr-20', 'Vymístění EMR – kabelová trasa v liště do 20 m'),
    ('rekonstrukce-hdr', 'Rekonstrukce HDR – zasekání nového rozvaděče'),
    ('rekonstrukce-hdr-1f', 'Rekonstrukce HDR – za každý 1F okruh / jistič'),
    ('rekonstrukce-hdr-3f', 'Rekonstrukce HDR – za každý 3F okruh / jistič'),
    ('ev-priprava', 'Cena přípravy elektromontáže pro autonabíječku'),
    ('ev-solax', 'Cena elektromontáže autonabíječky Solax'),
    ('ev-abl-vestel', 'Cena elektromontáže autonabíječky ABL, Vestel'),
    ('wattrouter-nord', 'Cena za elektromontáž Wattrouter / Nord'),
    ('ssr-rele', 'Cena za každý 1 ks SSR relé k Wattrouter / Nord / Home Assistant'),
    ('tigo-rss', 'Cena za kompletní elektromontáž TIGO RSS Transmitter'),
    ('tigo-cca', 'Cena za kompletní elektromontáž TIGO CCA + zřízení monitoringu'),
    ('internet-stridac', 'Kabelové připojení internetu ke střídači do 20 m'),
    ('powerline-wifi', 'Cena za instalaci Powerline adaptéru / WiFi repeateru'),
    ('home-assistant-hw', 'Instalace Home Assistant HW – montáž zařízení, napájení, ethernet (bez nastavení SW)'),
    ('ac-rozvadec-bez-backup', 'AC rozvaděč bez Back Up – výroba'),
    ('ac-rozvadec-hybrid', 'AC rozvaděč Hybrid – výroba'),
    ('ac-rozvadec-full-backup', 'AC rozvaděč Full Back Up – výroba'),
    ('dc-rozvadec-1-string', 'DC rozvaděč 1× string – výroba'),
    ('dc-rozvadec-2-string', 'DC rozvaděč 2× string – výroba'),
    ('dc-rozvadec-3-string', 'DC rozvaděč 3× string – výroba'),
    ('technicky-check', 'Technický check'),
    ('technicky-check-dron', 'Technický check se zaměřením střechy pomocí dronu'),
    ('kabelova-drazka', 'Cena za vysekání kabelové drážky'),
    ('vymena-chranice-a', 'Výměna proudového chrániče za typ A'),
    ('zemnici-tyce-bungalov', 'Montáž zemnících tyčí se svodem z panelů – bungalov'),
    ('zemnici-tyce-np', 'Montáž zemnících tyčí se svodem z panelů – 1 NP / 2 NP'),
    ('servisni-hodinova-sazba', 'Servisní hodinová sazba'),
    ('viceprace-hodinova-sazba', 'Vícepráce v rámci instalace – hodinová sazba'),
    ('sklad-hodinova-sazba', 'Práce ve skladu – hodinová sazba'),
    ('cestovne-servis', 'Cestovné – servis'),
    ('doprava-dodavka', 'Cena za dopravu – vlastní dodávka'),
    ('doprava-osobni-vuz', 'Cena za dopravu – osobní vůz')
)
insert into public.price_item_usage (owner_id, price_item_id, usage_count)
select il.owner_id, c.id, count(*)
from public.invoice_lines il
join catalog c on lower(btrim(il.description)) = lower(btrim(c.description))
group by il.owner_id, c.id
on conflict (owner_id, price_item_id) do nothing;

create function public.increment_price_item_usage(p_item_id text)
returns bigint
language sql
security invoker
set search_path = ''
as $$
  insert into public.price_item_usage (owner_id, price_item_id, usage_count)
  values ((select auth.uid()), p_item_id, 1)
  on conflict (owner_id, price_item_id) do update
    set usage_count = public.price_item_usage.usage_count + 1,
        updated_at = now()
  returning usage_count;
$$;
revoke all on function public.increment_price_item_usage(text) from public, anon;
grant execute on function public.increment_price_item_usage(text) to authenticated;
