# Masar

Backend interview study as a metro map. Each topic is a station, each lesson is an animated scene, and every line ends at the interview.

**Open it:** https://hamednallah.github.io/masar/

Masar (مسار) means track or route.

## What it does

- **Lessons:** one idea per screen, at most 45 words, with an animated diagram and one question. Arrow keys step, space pauses.
- **Review:** flashcards scheduled with FSRS through [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs).
- **Today:** four study blocks and the next station.
- **Plan:** a four-week project checklist and a calendar feed.
- **Offline:** installable, no account, no server. Progress stays in the browser and moves between devices as a file.

## How it is built

Angular 22, signals, zoneless, no UI library. A lesson is plain data: nodes, tracks, steps and trains. One scene component draws all of them, so a new lesson needs no new drawing code.

```
src/app/content   lessons, map and plan as data
src/app/scene     the animation engine
src/app/core      progress, geometry, types
src/app/pages     today, lesson, review, plan, map
```

`lessons.spec.ts` checks every lesson: known nodes, real tracks under every train, 45 words at most, and at least one source.

## Run it

```bash
npm ci
npx ng serve
npx ng test --watch=false
```

Each lesson lists its sources. Corrections are welcome as issues.
