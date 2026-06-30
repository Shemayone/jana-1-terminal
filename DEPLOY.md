# Nasazení JANA/1 na Northflank

## 0. Důležité — soukromí
Složka `data/` obsahuje tajné lore + hesla v čitelné podobě, a do nasazení MUSÍ jít
(server je potřebuje). Proto **GitHub repozitář musí být PRIVÁTNÍ**.
`_article_keys.txt` (GM klíče) a `logs/` se do repa ani image nedostanou (.gitignore/.dockerignore).

## 1. GitHub (jednou)
Vytvoř **privátní** repo a nahraj obsah této složky (`JANA_server`) do jeho kořene.
Na svém počítači v této složce:

    git init
    git add .
    git commit -m "JANA server"
    git branch -M main
    git remote add origin https://github.com/<UZIVATEL>/<REPO>.git
    git push -u origin main

(Bez gitu: použij GitHub Desktop — „Add local repository" → publish jako Private.)

## 2. Northflank
1. Účet na northflank.com (free), v Account settings připoj GitHub.
2. Create Project.
3. Services → Create service → **Combined service**.
4. Repository = tvůj repo, Branch = `main`.
5. Build → **Dockerfile** (Northflank ho najde v kořeni).
6. Networking/Port: **3000**, nastav jako **Public** (dostaneš HTTPS doménu).
7. Deploy.

## 3. Proměnné prostředí (Northflank → Service → Environment)
- `SESSION_SECRET` = dlouhý náhodný řetězec (NE do repa, jen sem).
- `NODE_ENV=production` (už je v Dockerfile, ale klidně nastav i zde).

## 4. Ověření
- Otevři vygenerovanou HTTPS adresu → přihlašovací obrazovka terminálu.
- V logu služby uvidíš: `[JANA] loaded 91 entries, 4 users`.

## Aktualizace obsahu
Edituj v editoru → export → nahraď soubory v `data/` → `git add . && git commit && git push`.
Každý push spustí automatický redeploy. (Pozn.: přihlášení i `logs/` se při redeployi
vynulují — session jsou v paměti, logy na dočasném disku kontejneru.)
