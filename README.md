# Planner (JSON) - eenvoudige project & taken app

Deze repository bevat een eenvoudige webapp gebouwd met Node.js en een statische frontend (HTML/CSS/JS). Alle data wordt opgeslagen in JSON-bestanden in de map `data/` (geen SQL-database).

## Feature overzicht
- Gebruikers: registratie/login (wachtwoord gehasht met bcrypt), opgeslagen in `data/users.json`.
- Projecten: maak projecten aan, voeg leden toe (uit `users.json`). Projecten opgeslagen in `data/projects.json`.
- Taken: taken opgeslagen in `data/tasks.json`. Taken kunnen toegewezen worden aan gebruikers, gemarkeerd als afgerond en voorzien worden van een Git-link.
- Frontend communiceert met Node API via fetch; Node.js leest en schrijft JSON-bestanden.

## Bestandsstructuur

```
Planner/
  server.js           # Express server en API
  package.json
  README.md
  data/
    users.json
    projects.json
    tasks.json
  public/
    index.html
    css/style.css
    js/app.js
```

## Hoe JSON-bestanden worden gelezen en geschreven

In `server.js` zijn helperfuncties `readJSON(file)` en `writeJSON(file, data)` die synchronously de JSON-bestanden in `data/` openen en bijwerken met `fs.readFileSync` / `fs.writeFileSync`.

Belangrijk:
- We gebruiken sync I/O voor eenvoud en determinisme; in een productie-omgeving is async I/O of een echte database aan te raden.
- Alle wijzigingen (projecten/taken/users) worden door Node bijgewerkt via deze helpers.

## API routes

Authenticatie gebruikt server-side sessies (express-session). Gebruik van endpoints vereist inloggen (behalve `/api/register` en `/api/login`).

- POST /api/register { username, password, displayName } -> registreert en logt in
- POST /api/login { username, password } -> logt in
- POST /api/logout -> logt uit
- GET /api/me -> retourneert huidige gebruiker

- GET /api/users -> lijst gebruikers

- GET /api/projects -> lijst projecten
- POST /api/projects { name, description, members[] } -> maak project
- PUT /api/projects/:id -> update project
- DELETE /api/projects/:id -> verwijder project

- GET /api/tasks -> lijst taken
- POST /api/tasks { title, description, assigneeId, projectId } -> maak taak
- PUT /api/tasks/:id -> update taak (done, gitLink, assigneeId, ...)
- DELETE /api/tasks/:id -> verwijder taak

Response formats zijn JSON. Foutcondities gebruiken HTTP-statuscodes (400/401/404).

## Installatie

1. Node.js (v14+) installeren.
2. In de projectmap: `npm install`.
3. Start de server: `npm start`.
4. Open browser: `http://localhost:3000`.

Op Windows Powershell (voorbeeld):
```
cd C:/code/Planner; npm install; npm start
```

## Gebruikershandleiding (kort)

1. Registreer een account via de UI of log in.
2. Maak een nieuw project aan en selecteer leden uit de dropdown.
3. Selecteer een project, maak taken aan en wijs taken toe aan gebruikers.
4. Markeer taken als afgerond; voeg eventueel een Git-link toe via de knop "Voeg Git-link toe".

## Ontwerpkeuzes en veiligheid

- Wachtwoorden worden gehasht met bcrypt.
- Sessies worden opgeslagen in geheugen (express-session). Voor productie: gebruik een sessie-store en veilige secret.
- Bestanden worden lokaal opgeslagen in `data/`. Maak backups indien nodig.

## Toekomstige verbeteringen

- Gebruik async file I/O of database voor schaalbaarheid.
- Valideren van velden en betere foutafhandeling.
- Verbeter UI/UX en drag & drop taken.

---

Als je wilt, kan ik uitbreidingen toevoegen: e2e-tests, async file I/O, of een eenvoudige Dockerfile.
