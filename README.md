<img src="docs/logo.svg" alt="Crowd Dx" width="260">

# Crowd Dx

**Can a whole room diagnose a mystery patient?** Crowd Dx is a live group game. A host opens a room, reveals clues about a fictional patient one at a time, and everyone guesses the diagnosis from their phone. The room's answer shifts live on the big screen until the reveal.

**Play it:** https://crowd-dx.vercel.app

Built solo in 90 minutes at [Supabase Builder Day NYC](https://supabase.com/builderday) on December 10, 2026. [Project page](https://supabase.com/builderday/city/new-york/p/crowd-dx-diagnose-a-mystery-patient-tog).

![Host screen: the clues so far, a QR code to join, and the room's live diagnosis chart](docs/screenshots/02-host-live.png)

## Screenshots

| The big screen after the reveal | A player's phone |
|---|---|
| ![Host screen after the reveal, with the answer, a teaching point, and how the room voted](docs/screenshots/04-host-reveal.png) | <img src="docs/screenshots/03-player-vote.png" alt="Phone screen: clues, diagnosis buttons, and the room's live chart" width="260"> |

| Home | The reveal on a phone |
|---|---|
| ![Home page: join a room with a code, or host one](docs/screenshots/01-home.png) | <img src="docs/screenshots/05-player-reveal.png" alt="Phone screen after the reveal: You got it, the answer, and the room's votes" width="260"> |

The votes in these screenshots are test data.

## How it works

1. **Host a room.** You get a 5-character code and a QR code for the big screen.
2. **Players join from their phones.** No sign-up; scanning the code is enough.
3. **The host reveals clues one at a time.** After each clue, everyone picks a diagnosis and can change it until the next clue.
4. **The room's guesses update live.** Watch the crowd swing from "panic attack" to "pulmonary embolism" as the swollen calf shows up.
5. **Reveal the answer.** Everyone sees whether they got it, with a short teaching point.

There are three cases: The Breathless Barista, The Marathon Mystery, and The Sweet Smell.

## How it uses Supabase

| Feature | What it does here |
|---|---|
| **Database** (Postgres) | `cases`, `rooms`, and `guesses` tables. Schema in [`supabase/migrations/0001_crowd_dx.sql`](supabase/migrations/0001_crowd_dx.sql) |
| **Auth** | Anonymous sign-in gives every visitor a real user ID with no sign-up form |
| **Realtime** | `postgres_changes` subscriptions push clue reveals and votes to every screen in the room |
| **Row Level Security** | The rules live in the database, not the UI (see below) |

### Who can do what (enforced by RLS)

- Anyone can read the case list, rooms, and vote counts. Clues are released one at a time, and the answer only after the reveal, through a database function.
- Any signed-in visitor can host a room. **Only the host** can advance clues, reveal the answer, or clear votes in that room.
- A player gets **one vote per clue**, can change it, and can only vote on the room's **current** clue, **before** the answer is revealed.
- Nobody can create a room in someone else's name.

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your Supabase project URL and publishable key
npm run dev
```

In your Supabase project: run both files in `supabase/migrations/` in the SQL Editor, in order, and turn on **Allow anonymous sign-ins** under Authentication.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, Supabase, deployed on Vercel. Started from the official `with-supabase` starter.

## Known limits

- Clearing site data gives a visitor a new anonymous identity, so a determined player could vote twice.
- The QR code image comes from a public QR service. If it is unavailable, the room code and URL are still shown.

## Disclaimer

All patients are fictional. Crowd Dx is an educational game and is **not medical advice**.
