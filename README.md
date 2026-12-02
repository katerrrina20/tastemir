# TasTemir — Gym Booking System

| | |
|---|---|
| **Lecture time** | Tuesday, 17:00–20:00 |
| **Group** | Team 10- TasTemir |
| **Team** | 10 |
| **Project** | TasTemir — Gym Booking System |

## Team

| Student ID | GitHub | My contribution |
|---|---|---|
| 24B031139 | [ayaulym-akj](https://github.com/ayaulym-akj) | Security and roles (user / admin permissions), gamification in profiles, subscriptions and visit tracker |
| 24B031918 | [dariyanaz](https://github.com/dariyanaz) | Frontend: admin panel, class duration, trainer panel and attendance, time-zone fix, RU/KZ/EN, mobile view and PWA, light theme, Music room |
| 24B032097 | [fill in] | Project manager (GitHub, task split); frontend: filters, user profile, music voting; booking cancellation; wallet and membership plans |
| 25B032321 | [fill in] | Booking process and cancellation fixes; server and deployment |
| 25B031327 | [fill in] | Backend: role security, duplicate bookings, booking only free and future classes; filter by city and hall |

## What the system does

TasTemir is a web system (and installable phone app) for a fitness club.

- **Clients** register, top up a wallet, buy a membership (8–20 sessions), find classes with search and filters, book and cancel them, see their statistics and take part in the **Music room** (weighted music voting, DJ of the class, shared playlist).
- **Trainers** see their own classes and the list of clients, mark attendance and edit their profile card.
- **Administrators** create and delete classes (direction, trainer, city, hall, level, date, time, duration, capacity) and see bookings and free places.
- The interface works in **Russian, Kazakh and English**, on a computer or a phone (PWA), in a light or dark theme.

Rules checked on the server: no overbooking, no double booking, no booking of past classes, each booking uses one membership session (cancelling a future booking returns it), roles are checked for every admin and trainer endpoint.

## Repository structure

| Path | What it is |
|---|---|
| `back/` | Source code — backend: Django 6 + Django REST Framework + SimpleJWT, SQLite |
| `frontend/` | Source code — frontend: Angular 21 (TypeScript), PWA |
| `seed/demo_data.json` | Demo data: accounts, classes, bookings, music votes and tracks |
| `back/.env.example` | Example settings. The real `back/.env` (secret key) is **not** in git |
| `docs/` | Aim, objectives, competitor analysis, SWOT, use-case / ER / architecture diagrams |
| `AI_USAGE.md` | How we used AI tools |

> The source code is in `back/` and `frontend/` (this is our `src/`). We kept these two folders so that the paths in our commits stay the same.

## How to run

You need Python 3.12+ and Node.js 22 LTS.

**1. Backend** (first terminal):

```bash
cd back
python -m venv venv
# Windows: venv\Scripts\activate      macOS/Linux: source venv/bin/activate
pip install -r requirements.txt

# create back/.env from the example with a new random secret key
python -c "import secrets,pathlib;p=pathlib.Path('.env');p.write_text(pathlib.Path('.env.example').read_text(encoding='utf-8').replace('change-me-to-a-long-random-string',secrets.token_urlsafe(50)),encoding='utf-8')"

python manage.py migrate
python manage.py seed_demo          # demo accounts, classes, bookings, music
python manage.py runserver          # http://127.0.0.1:8000
```

**2. Frontend** (second terminal):

```bash
cd frontend
npm install
npm start                           # http://localhost:4200
```

**Demo accounts** (password for all: `Demo12345!`, for local testing only):

| Role | Login |
|---|---|
| Admin | `demo_admin` |
| Trainer | `aibek`, `salima`, `madina` |
| Client | `demo_user`, `aigerim` (10 visits — "legend", DJ), `arman`, `timur` |

`python manage.py seed_demo --reset` deletes all classes and loads the demo data again. Dates in the seed are relative to today, so the schedule always has past and future classes.

## Status of the 4 demo components

| Component | Status | Where |
|---|---|---|
| 5+ functions | ✅ Works | 1) registration and login with roles; 2) booking and cancellation with limits; 3) wallet and membership plans; 4) admin panel; 5) trainer panel with attendance; 6) profile with statistics; 7) Music room — `back/api/views.py` |
| Multi-language | ✅ Works | RU / KZ / EN switcher on every page, also for dates; the choice is saved — `frontend/src/app/core/i18n/` |
| Search | ✅ Works | Search by class, trainer, city, hall, direction; server filters `/api/classes/?city=&hall=`; filters by level, time, date, free places — `frontend/src/app/pages/schedule/` |
| Admin panel | ✅ Works | "Manage schedule" (protected by `adminGuard` and `IsAdminRole`) + Django admin at `/admin/` — `frontend/src/app/pages/admin/` |

## Security

- No passwords or keys in the repository: the secret key is in `back/.env`, which is in `.gitignore`; `back/.env.example` shows the format.
- The database file (`db.sqlite3`) is not in git; demo data comes from `seed/`.
- Demo passwords in `seed/demo_data.json` are for local testing only.
