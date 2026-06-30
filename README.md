# JANA/1 — chráněný server (hosting verze)

Tahle složka je **hostovaná verze** terminálu JANA/1, kde tajný obsah nikdy
neopustí server. Hráč v prohlížeči dostane jen to, na co má LAVO clearance.

## Dvě verze — nepleť si je

| | Kde žije | Data | K čemu |
|---|---|---|---|
| **Offline standalone** (`../JANA/JANA-1_ISB_archive_standalone.html`) | jeden HTML soubor | **všechno uvnitre** | **GM master kopie** — jen pro tebe, plný přístup, funguje po dvojkliku |
| **Server** (tahle složka) | Node server | tajemství zůstávají na serveru | **pro hráče** — hostuješ na webu, filtruje podle clearance |

Standalone **nikdy nedávej hráči** — má v sobě celý korpus včetně LAVO-1.

## Spuštění lokálně

```bash
cd JANA_server
npm install
npm start            # → http://localhost:3000
```

Otevři `http://localhost:3000`, zapni páku napájení, přihlas se. (Přihlašovací
údaje a override klíče jsou v `data/jana_data.json`.)

## Jak ochrana funguje

Prohlížeč nikdy nedostane celý archiv. Tok je:

1. `GET /api/bootstrap` — jen **netajná** konfigurace pro boot a login (sekce,
   popisky LAVO, seznam identů, *názvy měst* pro override — **ne klíče**).
2. `POST /api/login` — server ověří ident + heslo. Heslo se do prohlížeče
   nikdy neposílá.
3. `GET /api/data` — vrátí záznamy **odfiltrované podle clearance**: u
   povolených plné tělo, u zamčených jen kartu (název + LAVO, **bez** těla,
   obrázků a 3D modelu). Index tak vypadá jako dřív, ale tajný obsah nikde není.
4. `POST /api/override` — server ověří countersign klíč a odemkne vrstvu;
   teprve pak `GET /api/data` pošle nově odemčená těla.

F12 ve výsledku vidí jen to, co hráč právem otevřel — tajné záznamy v jeho
prohlížeči fyzicky nejsou.

## ⚠ Důležité při nasazení

- **Ochrana je na úrovni webu, ne gitu.** Složka `data/` má tajemství v
  čitelné podobě. Když repo nahraješ na **veřejný** GitHub, `data/` tam bude
  vidět. Drž repozitář **privátní**, nebo data nahraj na server jinak.
- Při hostování přes HTTPS nastav:
  ```bash
  NODE_ENV=production
  SESSION_SECRET=<dlouhý náhodný řetězec>
  ```
  (`secure` cookie se pak vyžaduje jen přes HTTPS — server už počítá s
  proxy přes `trust proxy`.)
- Funguje na jakémkoli Node hostingu (Render, Railway, Fly.io, VPS…).
  `PORT` bere z prostředí.

## Úprava lore / přihlašovacích údajů

Edituj soubory v `data/` (stejný formát jako offline build) a restartuj server.
Přihlášení a override jsou v `data/jana_data.json` → `login` a `override`.
Pro pohodlnou editaci obsahu dál používej `../JANA/JANA-1_editor.html`,
výsledné `entries_*.json` + `jana_data.json` zkopíruj do `data/`.

> Pozn.: session se drží v paměti procesu (MemoryStore). Pro jednoho GM +
> hráče to stačí; při restartu serveru se přihlášení vynuluje. Pro větší
> nasazení vyměň za perzistentní session store.

## Logování relací

Každá relace se zapisuje do čitelného přepisu **`logs/<uživatel>.log`** (složka
`logs/` se vytvoří sama, je v `.gitignore`). Zaznamenává se: zadaný IDENT,
přihlášení (úspěch/odmítnutí), začátek relace, **zadané příkazy**, **otevřené
články**, pokusy o override a odhlášení — vše s časovou značkou (místní čas
serveru). Aliasy téhož uživatele (MG-3191, JIRI, JIRKA…) padají do jednoho
souboru pod kanonickým identem.

Ukázka řádku:
```
[2026-06-30 14:22:15] CLANEK   groombridge -- GROOMBRIDGE 34   #l9QLaFAB
```
(`#…` je krátké ID relace — odlišuje jednotlivá sezení téhož uživatele.)

**Hesla se nelogují.** Loguje se jen ident a výsledek (OK/ODMÍTNUTO), ne heslo
ani override klíč. Když bys přesto chtěl zaznamenávat i zadaná hesla (jsou to
herní hesla), spusť server s `LOG_PASSWORDS=1`:
- cmd:        `set LOG_PASSWORDS=1 && npm start`
- PowerShell: `$env:LOG_PASSWORDS=1; npm start`

## Uživatelé a víceúrovňová oprávnění (ABAC)

LAVO 1–10 řídí přístup k **celému článku**. Navíc lze zamknout i **úsek uvnitř
článku** podle atributů uživatele. Tři osy:

1. **LAVO** — obecné (`{ "lavo": 2 }` = LAVO-2 a hlubší)
2. **DIR / sekce** — `{ "dir": 1 }`, `{ "dir": 1, "section": "A" }`
3. **konkrétní osoba** — `{ "dir": 1, "service": "3191" }`

### Databáze uživatelů — `data/users.json`

Čtyři uživatelé (hesla/idents/služ. čísla snadno změníš v souboru):

| Jméno | IDENT (příklad) | Heslo | LAVO | DIR / Sekce | Sl.č. |
|---|---|---|---|---|---|
| por. Jiří Martínez-Giap | MG-3191 | OZVENA | 4 | DIR-1 / A | 3191 |
| plk. Boris Vatutin (řídící důstojník Giapa) | BV-1147 | VLADIVOSTOK | 3 | DIR-1 / A | 1147 |
| por. Jan Wiedermann | JW-3204 | KOMETA | 4 | DIR-2 / A | 3204 |
| genmjr. Petar Zoltán | PZ-0002 | ORLICE | 2 | DIR-1 / velení | 0002 |

### Zamčený úsek v článku

Tělo článku (`body`) může mít kromě řádků i blok s vlastním zámkem:

```json
"body": [
  " Běžný text článku ...",
  { "req": [ {"lavo":2}, {"dir":1,"section":"A"} ],
    "label": "VOJENSKÁ TECHNIKA",
    "okey": "ARZENAL-7K2-MIG",
    "body": [ " Tajný řádek 1", " Tajný řádek 2" ] },
  " Další běžný text ..."
]
```

`req` = seznam grantů s významem **NEBO** (stačí splnit jeden). `okey` je
nepovinný countersign — kdo úsek atributy nesplní, může ho odemknout zadáním
klíče. Server úsek vyřízne ještě před odesláním; nesplněný text se do
prohlížeče vůbec nedostane.

**Příklad (Mapinduzi):** úsek „vojenská technika" má `req` = LAVO-2 **nebo**
DIR-1/Sekce A. Giap (DIR-1/A) ho vidí, jeho řídící důstojník Vatutin (DIR-1/A)
i Zoltán (LAVO-2) také; redigovaný zůstane jen Wiedermann (DIR-**2**, stejné
LAVO jako Giap, ale jiný direktorát) — uvidí „▆ ÚSEK UTAJEN" s důvodem.

**Odemčení klíčem v terminálu:** u zamčeného úseku se zobrazí `ODEMKNOUT U1`.
Hráč ten příkaz napíše, JANA si vyžádá countersign, a po ověření úsek odhalí
(a zapíše do logu jako `USEK ... PRIJAT/ODMITNUT`).

### Vyhrazený přístup (animace ověření)

Když uživatel na zamčený úsek **má** přístup (atributy nebo klíč), úsek se
neukáže rovnou — JANA ho označí jako **▌ VYHRAZENÝ PŘÍSTUP ▐**, přehraje ~4s
„ověřuji oprávnění u Direktorátu 2…" (loading bar) a teprve pak text odhalí.
Ověření se přehraje jednou za relaci pro daný úsek; při dalším zobrazení se
jen připomene „oprávnění již ověřeno". (Technicky: server autorizovaný úsek
obalí markerem `@@PRIV@@`, klient z něj udělá animovaný reveal.)

> Robustnost: server čte datové JSON přes `loadJSON()`, který si ořízne
> případné NUL bajty (OneDrive/sync občas soubor null-paddne) — tím se vyhne
> pádu „Unexpected non-whitespace character after JSON".

## Obrázky (AD-2 grafika)

Obrázky se **neukládají do JSONu** (žádný base64), ale jako soubory v
**`data/media/`**. V záznamu je jen název: `"imgs": ["mapinduzi-0.png"]`.

Postup přidání obrázku:
1. Zkopíruj PNG (ideálně v odstínech šedi, ~240 px) do `JANA_server/data/media/`.
2. V editoru do pole „Obrázky" napiš jeho název (jeden na řádek), exportuj a
   nahraj `entries_*.json` do `data/`.
3. Restartuj server.

Server obrázek vystaví přes **`GET /api/media/<id-záznamu>/<n>`** a **ověří
LAVO** — u článku nad tvé oprávnění vrátí 403, takže obrázek tajného spisu se
ven nedostane (stejně jako jeho text). Terminál si ho z té adresy stáhne a
vykreslí zeleně na AD-2. Výhody: malý a robustní JSON, obrázek se načte až při
otevření spisu.
