# Masar

Learn backend systems and Angular on a bench of working models. Every lesson is a small machine: flip its levers, break it, fix it.

**Open it:** https://hamednallah.github.io/masar/

Masar (مسار) means track or route.

## What it does

- **Lessons:** an isometric model, one idea per step, code where it helps, and an "Inside" note for the second reading. Levers change the model.
- **Mastery:** questions, then say it aloud, then build a drill.
- **Paths:** ten paths from first step to strong. Empty pegs are planned lessons.
- **Review:** flashcards scheduled with FSRS through [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs).
- **Today:** four study blocks and the next station.
- **Plan:** a four-week project checklist and a calendar feed.
- **Offline:** installable, no account, no server. Progress stays in the browser and moves between devices as a file.

## How it is built

Angular 22, signals, zoneless, no UI library. A lesson is plain data: nodes, tracks, steps, levers and parcels. One scene component draws all of them from a library of isometric parts, so a new lesson needs no new drawing code.

```
src/app/content   lessons, paths and plan as data
src/app/scene     the animation engine
src/app/core      progress, geometry, types
src/app/pages     today, path, lesson, review, plan
```

`lessons.spec.ts` checks every lesson: known nodes, real tracks under every parcel, every lever, 45 words at most, and at least one source.

## Run it

```bash
npm ci
npx ng serve
npx ng test --watch=false
```

Each lesson lists its sources. Corrections are welcome as issues.
