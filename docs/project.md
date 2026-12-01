# TasTemir — project documentation

## Problem

Clients of fitness clubs in Almaty usually book group classes by phone, in messengers or at the reception. They do not see how many places are left, who the trainer is, or which classes they have already booked. Administrators keep the schedule in notes or spreadsheets, and trainers do not know in advance who will come.

## Aim

To build a web system for a fitness club, TasTemir, where clients find and book group classes, trainers manage their classes and attendance, and administrators manage the schedule — in Russian, Kazakh and English, on a computer or a phone.

## Objectives

1. A client can register, top up a wallet, buy a membership (8–20 sessions) and book or cancel classes; each booking uses one session, and the system does not allow overbooking, double booking or booking a class that has already started.
2. An administrator can create and delete classes (title, direction, trainer, city, hall, level, date, time, duration, capacity); only the admin role can open the admin panel and its API.
3. A trainer can see their own classes with the list of clients, mark attendance after the class starts, and edit their profile card.
4. The whole interface works in RU, KZ and EN, on a phone (installable app, PWA) and in a light or dark theme.
5. Clients take part in their classes through the Music room: voting with weight by level, DJ of the class, and a playlist.

## Competitor analysis

| Competitor | Strengths | Weaknesses | How TasTemir is different |
|---|---|---|---|
| 1Fit (Kazakhstan) | One subscription for many gyms and studios, app with a map and QR entry, instalments | Aggregator: does not run one club's schedule, trainers or attendance; the club does not own the client relationship | The club's own system: schedule, trainers, attendance, admin panel and gamification for its members |
| Invictus app (Invictus Fitness) | Own app of a big chain: QR entry, group class schedule, EN/KZ/RU | Only for one chain, only as a store app; no community features like choosing music | Works in the browser and installs as an app; trainer panel with attendance; Music room with DJ and playlist |
| ClassPass (international) | Thousands of studios, credits for classes, search by location and time | Not available in Kazakhstan; no Kazakh language; credit prices change | Local, three languages including Kazakh, simple booking with a clear number of free places |

## SWOT

| **Strengths** | **Weaknesses** |
|---|---|
| Three languages: RU, KZ, EN | Not deployed yet: runs locally, SQLite database |
| Works on a phone and installs as an app (PWA) | Payment is a demo: the wallet is topped up without a real bank |
| Three roles (client, trainer, admin) checked on the server | Only manual tests |
| Unique Music room: weighted voting, DJ, playlist | Class titles and descriptions from the database are not translated |
| Trainer panel with attendance and statistics | No notifications |
| **Opportunities** | **Threats** |
| More people in Kazakhstan do sport and use fitness apps | Strong aggregators (1Fit, Push30) with large networks |
| Clubs want their own app, not only aggregators | Big chains already have their own apps |
| Online payment and subscriptions (e.g. Kaspi) | People do not want to install one more app |
| Reminders before classes | Personal data must be protected (passwords, phones) |
| Several clubs and cities (filter by city and hall already works) | |

## Diagrams

### Use-case diagram

Actors: Guest, Client, Trainer, Admin.

![Use-case diagram](diagrams/use-case.png)

### ER diagram

Tables: User, Profile (role, membership, wallet), Trainer, FitnessClass (city, hall, duration, DJ), Booking (attended), MusicVote, TrackSuggestion, TrackSuggestion likes.

![ER diagram](diagrams/er.png)

### Architecture

![Architecture](diagrams/architecture.png)

The source files of the diagrams (`*.dot`, Graphviz) are in `docs/diagrams/`.
