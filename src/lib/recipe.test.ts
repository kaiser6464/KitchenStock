import { parseRecipe } from './recipe';

const curry = '35 min – everything is already in\n\nYou need:\n• 150g red lentils\n• 1 red onion, chopped\n- 1 tin coconut milk\n\nMethod:\n1. Soften the onion 5 min.\n2) Add the lentils and coconut milk.\nSimmer 20 min.\n\nLentils are a good source of folate.';

test('splits a recipe into intro, ingredients, steps and tips', () => {
  expect(parseRecipe(curry)).toEqual({
    intro: ['35 min – everything is already in'],
    ingredients: ['150g red lentils', '1 red onion, chopped', '1 tin coconut milk'],
    steps: ['Soften the onion 5 min.', 'Add the lentils and coconut milk. Simmer 20 min.'],
    tips: ['Lentils are a good source of folate.'],
  });
});

test('Windows line endings and extra blank lines still parse', () => {
  const r = parseRecipe(curry.replace(/\n/g, '\r\n').replace('Method:', '\r\n\r\nMethod:'));
  expect(r.ingredients).toHaveLength(3);
  expect(r.steps).toHaveLength(2);
});

test('numbered steps without a Method heading are still steps', () => {
  expect(parseRecipe('5 min\n\n1. Fry the eggs.\n2. Add bacon.')).toEqual({ intro: ['5 min'], ingredients: [], steps: ['Fry the eggs.', 'Add bacon.'], tips: [] });
});

test('free text with no structure is all intro', () => {
  expect(parseRecipe('2 min\n\nA pot of yoghurt with berries.')).toEqual({ intro: ['2 min', 'A pot of yoghurt with berries.'], ingredients: [], steps: [], tips: [] });
});

test('nothing gives nothing', () => {
  expect(parseRecipe(undefined)).toEqual({ intro: [], ingredients: [], steps: [], tips: [] });
});
