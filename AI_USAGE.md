# AI usage

We used AI tools as helpers. Every result was run, checked in the browser and in the database, and committed by the team member from their own GitHub account.

| Member (ID) | AI tool | What we used it for | What we checked or changed ourselves |
|---|---|---|---|
| 24B031918 | Claude (Anthropic) | Code for: class duration, trainer panel and attendance, time-zone fix (+5 hours bug), RU/KZ/EN translation, mobile view and PWA, light theme, Music room; Kazakh date format | Ran the system and tested every feature as client, trainer and admin; checked the data in the database; found problems (missing duration, wrong trainer list, English dates in Kazakh mode, files lost after a merge) and asked for fixes; merged teammates' changes and made the commits herself |
| 24B031918 | Claude (Anthropic) | Moving the secret key to `.env`, `.env.example`, `seed/` demo data, use-case / ER / architecture diagrams, drafts of README, docs and the group report | Checked the diagrams against the final models and pages; checked that the project starts from a clean database with `migrate` + `seed_demo`; edited the texts |
| 24B031139 | ChatGPT (OpenAI) | Explaining Django REST permissions; examples of role checks (user / admin); ideas for gamification in the profile and the visit tracker | Wrote the permission classes for our models, tested that a user cannot open admin endpoints (403), changed the levels and numbers to fit our club |
| 24B032097 | ChatGPT (OpenAI), Claude (Anthropic) | Planning tasks and the GitHub workflow; code examples for schedule filters, the profile page, music voting, booking cancellation, wallet and membership plans | Checked every filter and the wallet / membership flow in the browser; fixed the code to match our API and models; set the plan prices and number of sessions herself; merged and committed |
| 25B032321 | ChatGPT (OpenAI) | Finding the reasons of booking and cancellation errors; explaining how to run Django and Angular on a server | Reproduced each error, tested the fix with real bookings (capacity, cancel, repeat booking); checked the run commands on his own computer |
| 25B031327 | ChatGPT (OpenAI), Claude (Anthropic) | Backend checks: duplicate bookings, booking only free and future classes; filter by city and hall (`/api/classes/?city=&hall=`) and its migration | Tested the API with different users and dates (past class, full class, second booking); checked the filter on the schedule page; reviewed the migration before committing |

## Rules we followed

- No passwords, keys or personal data were given to AI tools.
- We did not commit code that we had not run.
- Each member can explain the code in their part.
