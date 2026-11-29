import { normalizeDay, dayKcal, SLOTS } from './meals';

test('slots in order', () => expect(SLOTS).toEqual(['breakfast', 'lunch', 'dinner', 'snacks']));

test('old one-meal-per-person days are read as dinner', () => {
  expect(normalizeDay({ phil: { title: 'Steak' }, bethany: { title: 'Curry' } })).toEqual({
    note: undefined, phil: { dinner: { title: 'Steak' } }, bethany: { dinner: { title: 'Curry' } },
  });
});

test('new days pass through; missing people are empty', () => {
  expect(normalizeDay({ note: 'Defrost chicken', phil: { breakfast: { title: 'Eggs', kcal: 300 } } })).toEqual({
    note: 'Defrost chicken', phil: { breakfast: { title: 'Eggs', kcal: 300 } }, bethany: {},
  });
  expect(normalizeDay(undefined)).toEqual({ note: undefined, phil: {}, bethany: {} });
});

test('dayKcal adds what has calories, or null if none do', () => {
  expect(dayKcal({ breakfast: { title: 'a', kcal: 430 }, lunch: { title: 'b', kcal: 370 }, dinner: { title: 'c' } })).toBe(800);
  expect(dayKcal({ dinner: { title: 'c' } })).toBeNull();
});
