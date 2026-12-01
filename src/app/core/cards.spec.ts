import { expect, it } from 'vitest';
import { DefaultScheduler, Rating } from 'ts-fsrs';

it('a saved card can be reviewed again after a JSON round trip', async () => {
  const s = await DefaultScheduler();
  const first = s.review({ card: s.newCard({ now: new Date('2026-12-01') }), grade: Rating.Good, now: new Date('2026-12-01') }).card;
  const saved = JSON.parse(JSON.stringify(first));
  const back = { ...saved, dueAt: new Date(saved.dueAt), lastReviewAt: new Date(saved.lastReviewAt) };
  const second = s.review({ card: back, grade: Rating.Good, now: new Date('2026-12-06') }).card;
  expect(second.dueAt.getTime()).toBeGreaterThan(first.dueAt.getTime());
});
