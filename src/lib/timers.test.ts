import { findTimes, formatLeft } from './timers';

test('a range starts at the lower number and keeps the label', () => {
  expect(findTimes('Simmer 20–25 min, stirring now and then.')).toEqual([{ seconds: 1200, label: '20–25 min', perSide: false }]);
});

test('two times in a step give two timers, in order', () => {
  expect(findTimes('Boil 7 min for jammy yolks or 9 min for firm.').map((t) => t.seconds)).toEqual([420, 540]);
  expect(findTimes('Soften the onion 5 min, add the garlic and paste for 1 min.').map((t) => t.label)).toEqual(['5 min', '1 min']);
});

test('seconds and hours', () => {
  expect(findTimes('Microwave the fruit 30 sec')).toEqual([{ seconds: 30, label: '30 sec', perSide: false }]);
  expect(findTimes('Roast for 1 hr')).toEqual([{ seconds: 3600, label: '1 hr', perSide: false }]);
  expect(findTimes('Bake 25-30 minutes')[0]).toEqual({ seconds: 1500, label: '25–30 min', perSide: false });
});

test('"a side" is one side at a time', () => {
  expect(findTimes('Fry 6–7 min a side until cooked through')).toEqual([{ seconds: 360, label: '6–7 min a side', perSide: true }]);
  expect(findTimes('Dry-fry 2–3 min a side')[0].perSide).toBe(true);
});

test('sizes, days and overnight are not timers', () => {
  expect(findTimes('1 large sweet potato, 2cm cubes')).toEqual([]);
  expect(findTimes('Lid on and into the fridge overnight. Keeps 2 days.')).toEqual([]);
  expect(findTimes('Oven 150°C fan.')).toEqual([]);
});

test('formatLeft shows minutes and seconds, or hours', () => {
  expect(formatLeft(245_000)).toBe('4:05');
  expect(formatLeft(59_001)).toBe('1:00');
  expect(formatLeft(0)).toBe('0:00');
  expect(formatLeft(-5000)).toBe('0:00');
  expect(formatLeft(3_720_000)).toBe('1:02:00');
});
