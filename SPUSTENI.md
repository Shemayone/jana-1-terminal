# JANA/1 server — podrobné lokální spuštění (Windows)

Cíl: rozběhnout chráněný terminál na svém počítači a otevřít ho v prohlížeči
na `http://localhost:3000`. „localhost" znamená *tvůj vlastní počítač* — server
běží jen u tebe, nikdo zvenčí se na něj nedostane.

---

## Krok 0 — co je potřeba (jen jednou)

Server běží na **Node.js**. To je program, který umí spouštět JavaScript mimo
prohlížeč. Zkontroluj, jestli ho máš:

1. Stiskni `Win + R`, napiš `cmd`, Enter — otevře se **Příkazový řádek**.
2. Napiš a potvrď:
   ```
   node --version
   ```
3. Když to vypíše něco jako `v20.11.0`, máš hotovo — pokračuj krokem 1.
   Když to řekne *„node není rozpoznán jako…"*, Node nemáš — nainstaluj ho:
   - Jdi na <https://nodejs.org>, stáhni **LTS** verzi (velké zelené tlačítko).
   - Spusť instalátor, klikej **Next** (výchozí volby stačí), nakonec **Install**.
   - **Zavři a znovu otevři** příkazový řádek a ověř `node --version` znovu.

> Node s sebou nese i `npm` (správce balíčků). Ověř `npm --version` — taky má
> vypsat číslo.

---

## Krok 1 — otevři příkazový řádek ve správné složce

Server se musí spouštět **uvnitř složky `JANA_server`**. Nejjednodušší cesta:

1. Otevři **Průzkumník souborů** a najdi složku:
   ```
   C:\Users\Kaspa\OneDrive\Documents\Claude\Projects\Alien UISR TTRPG\JANA_server
   ```
2. Klikni do **adresního řádku** nahoře (kde je cesta), smaž ho, napiš `cmd`
   a stiskni Enter.
3. Otevře se příkazový řádek **už nastavený v té složce** (na začátku řádku
   uvidíš tu cestu).

Alternativa bez Průzkumníka — v příkazovém řádku napiš (uvozovky jsou kvůli
mezerám v cestě důležité):
```
cd "C:\Users\Kaspa\OneDrive\Documents\Claude\Projects\Alien UISR TTRPG\JANA_server"
```

---

## Krok 2 — nainstaluj závislosti (jen poprvé)

V tom příkazovém řádku napiš:
```
npm install
```
Stáhne to knihovny, které server potřebuje (Express a správu přihlášení).
Chvíli to trvá a vznikne podsložka `node_modules`. Hotovo poznáš podle řádku
typu `added 72 packages`. **Tohle stačí udělat jednou** (znovu jen když se
změní `package.json`).

---

## Krok 3 — spusť server

```
npm start
```
Měl bys vidět:
```
[JANA] loaded 49 entries, agent clearance LAVO-4, 3 override strata
[JANA] archive terminal on http://localhost:3000
[JANA] dev mode — set NODE_ENV=production and SESSION_SECRET when hosting over HTTPS
```
Tím server **běží**. Tohle okno příkazového řádku **nech otevřené** — když ho
zavřeš, server se vypne.

---

## Krok 4 — otevři terminál v prohlížeči

V prohlížeči (Chrome, Edge, Firefox…) jdi na:
```
http://localhost:3000
```
Objeví se terminál JANA/1. Přepni páku **napájení**, počkej na náběh, přihlas se
(IDENT a heslo jsou v `data\jana_data.json` → `login`).

---

## Krok 5 — zastavení serveru

V okně příkazového řádku, kde server běží, stiskni **`Ctrl + C`**. Případně to
okno prostě zavři.

---

## Příště (zkrácený postup)

Když už máš `npm install` za sebou, příští spuštění je jen:
```
cd "C:\Users\Kaspa\OneDrive\Documents\Claude\Projects\Alien UISR TTRPG\JANA_server"
npm start
```
a otevřít `http://localhost:3000`.

---

## Řešení problémů

**„node/npm není rozpoznán jako příkaz"**
Node není nainstalovaný, nebo jsi po instalaci nezavřel/neotevřel příkazový
řádek. Zopakuj Krok 0 a otevři **nové** okno.

**`Error: listen EADDRINUSE :::3000` (port je obsazený)**
Na portu 3000 už něco běží (třeba dřív spuštěný server). Buď zavři to druhé,
nebo spusť JANU na jiném portu:
- Příkazový řádek (cmd):
  ```
  set PORT=3001 && npm start
  ```
- PowerShell:
  ```
  $env:PORT=3001; npm start
  ```
Pak otevři `http://localhost:3001`.

**`Cannot find module 'express'`**
Neproběhl `npm install`, nebo jsi ve špatné složce. Ověř, že jsi v
`JANA_server` (musí tam být soubor `package.json`) a spusť `npm install`.

**Stránka v prohlížeči nenačte / „nelze se připojit"**
Server neběží (okno s `npm start` je zavřené nebo spadlo), nebo máš v adrese
jiný port, než na kterém server poslouchá. Zkontroluj výpis serveru —
poslední řádek `archive terminal on http://localhost:PORT` říká, kam jít.

**Změnil jsem lore/heslo a nic se nezměnilo**
Server čte data při startu. Po úpravě souborů v `data\` ho **restartuj**
(`Ctrl + C`, pak znovu `npm start`).

---

## Poznámky

- `http://localhost:3000` je dostupné **jen z tvého počítače**. Pro přístup
  hráče odjinud je potřeba skutečný hosting (viz `README.md`).
- Okno příkazového řádku slouží jako „motor" serveru — dokud běží, terminál
  funguje; jakmile ho zavřeš, zhasne.
