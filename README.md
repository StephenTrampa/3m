# 3m

Klikací fakturační nástroj pro tvorbu dokladů z ceníku prací, tisk do PDF a ukládání faktur do Supabase.

## Vývoj
yes
```bash
bun install
bun run dev
```

Lokální env proměnné jsou v `.env.local`; vzor je v `.env.example`.

## Údaje dodavatele

Všechny údaje dodavatele jsou uloženy v Supabase Auth v
`auth.users.raw_user_meta_data.invoice_settings` a editují se v aplikaci přes
**Nastavení dodavatele**. Profil obsahuje `name`, `addressLines` (pole řádků adresy),
`companyId`, `vatNote`, `email`, `phone`, `accountNumber`, `iban`, `bank` a `bic`.
IBAN se při ukládání i načítání dopočítává z českého čísla účtu.

Aplikace nemá pevně nastaveného dodavatele ani výchozí bankovní účet. Před exportem
vyžaduje jméno, adresu, osmimístné IČO a platný český účet. Starší neúplné profily
je potřeba doplnit. Změna profilu se projeví také při novém exportu starší faktury;
samostatná historická kopie dodavatele u faktury se neukládá.

## Stránkování PDF

Náhled i tisk používají stejné stránky A4. Aplikace po načtení fontů změří skutečné
výšky obsahu a rozdělí položky mezi stránky. Na pokračování zopakuje číslo faktury,
název zakázky a hlavičku tabulky; součet je pouze na poslední straně. Běžné položky
zůstávají celé. Pokud je samotný popis delší než celá A4, pokračuje na dalších
stranách a množství i ceny se zobrazí jen jednou. Záhlaví, které by samo přesáhlo
A4, zobrazí chybu a export zablokuje.

PDF nadále vzniká přes tiskový dialog prohlížeče. Při ukládání použij formát A4,
měřítko 100 % a vypnutá záhlaví a zápatí prohlížeče.

Regresní testy skutečného rozložení a PDF v Chromiu:

```bash
bunx --bun playwright install chromium
bun run test:browser
```

Testy spouštějí vlastní lokální Vite server a pracují se syntetickými daty bez
připojení k Supabase. Výstupní PDF jsou v ignorovaném adresáři `test-results/`.

## Gmail a Google Disk

Pro E-mail s PDF nastav veřejné ID OAuth klienta typu Web application v
`VITE_GOOGLE_CLIENT_ID` nebo jej zadej v aplikaci při prvním použití.
V projektu Google Cloud povol Gmail API a Google Drive API, v OAuth consent screen
povol příslušný účet a do Authorized JavaScript origins přidej
`https://3m-blond.vercel.app`. Aplikace požádá o gmail.compose, gmail.readonly a
drive.file. Nikdy nezadávej client secret do frontendu. Přístupový token je pouze
v paměti prohlížeče; při vypršení připoj účet znovu tlačítkem Ověřit odeslání v Gmailu.

E-mail vytváří koncept s PDF a příjemcem fakturace@3menergy.cz; nic sám neodesílá.
PDF předběžně archivuje na Disk; po návratu z Gmailu kontroluje odeslanou zprávu
podle jejího Message-ID a názvu přílohy. Pokud ji najde, archivuje skutečně
odeslanou přílohu a eviduje datum odeslání. Kontrola probíhá při návratu do
otevřené aplikace a po 30 sekundách s platným tokenem; po zavření aplikace
neprobíhá. Pokud Gmail přepíše Message-ID nebo uživatel změní název přílohy,
automatická kontrola ji nemusí najít. Koncept je dostupný v Gmailu ve složce
Koncepty, i pokud prohlížeč zablokuje automatické otevření nové karty.

Přehled faktur nabízí trvalé ruční skrytí, výchozí filtr aktivních faktur
(nezobrazuje zaplacené), všechny stavy a řazení na mobilu i počítači. Filtry
se pamatují v prohlížeči. Skrytí nemění stav ani částky a nezahrnuje mazání.

## Sbalitelné oddíly a četnost ceníku

Na přehledu lze kliknutím sbalit celý panel (Přehled, K řešení, Bankovní platby,
Uložené faktury) i jednotlivé skupiny podle stavu. Záhlaví obsahuje počet a u skupin
součet. Sbalení je pouze zobrazení; neoznačuje doklady jako skryté ani je nemaže.
V režimu „Jeden seznam“ zůstává řazení globální; v oddílech se řadí uvnitř skupiny.

Ceník je standardně řazen podle četnosti použití. Výchozí počty se jednorázově
odvozují z existujících řádků faktur se shodným popisem; staré kliky nebyly
evidovány. Každé další kliknutí na plus zvyšuje osobní čítač v databázi.
Odebrání položky čítač nezvyšuje. Shodné čítače zachovávají původní pořadí.
V případě výpadku připojení zůstane místní pořadí, synchronizace neúspěšného
kliku mezi zařízeními není zaručena.
