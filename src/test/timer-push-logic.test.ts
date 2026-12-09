import { buildPayload, isGone } from '../../supabase/functions/timer-push/logic';

test('payload carries the timer text, a per-timer tag and a link back to the plan', () => {
  expect(JSON.parse(buildPayload({ id: 'abc', title: 'Curry', body: 'Step 2 · 20–25 min is up' }))).toEqual({
    title: 'Curry', body: 'Step 2 · 20–25 min is up', tag: 'timer-abc', url: '/KitchenStock/#/plan',
  });
});

test('a phone that unsubscribed (404/410) is forgotten; other errors are not', () => {
  expect(isGone({ statusCode: 410 })).toBe(true);
  expect(isGone({ statusCode: 404 })).toBe(true);
  expect(isGone({ statusCode: 500 })).toBe(false);
  expect(isGone(new Error('network'))).toBe(false);
});
