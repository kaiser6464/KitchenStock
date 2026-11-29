import { isCountUnit, formatQty, parseAmount, fractionOf, UNITS } from './units';

test('unit groups', () => {
  expect(UNITS.count).toEqual(['item', 'pack', 'tin', 'jar', 'bottle', 'bag', 'box', 'slice', 'portion']);
  expect(UNITS.measured).toEqual(['g', 'kg', 'ml', 'l']);
  expect(isCountUnit('tin')).toBe(true);
  expect(isCountUnit('ml')).toBe(false);
});

test('formatQty', () => {
  expect(formatQty(1.2, 'kg')).toBe('1.2 kg');
  expect(formatQty(600, 'ml')).toBe('600 ml');
  expect(formatQty(4, 'pack')).toBe('×4 packs');
  expect(formatQty(1, 'pack')).toBe('×1 pack');
  expect(formatQty(3, 'item')).toBe('×3');
  expect(formatQty(2, 'box')).toBe('×2 boxes');
  expect(formatQty(0.333333, 'l')).toBe('0.33 l');
});

test('parseAmount accepts the paired unit', () => {
  expect(parseAmount('250 g', 'kg')).toBe(0.25);
  expect(parseAmount('1.5kg', 'g')).toBe(1500);
  expect(parseAmount('150', 'ml')).toBe(150);
  expect(parseAmount('0.5 l', 'ml')).toBe(500);
  expect(parseAmount('2', 'tin')).toBe(2);
  expect(parseAmount('abc', 'g')).toBeNull();
  expect(parseAmount('', 'g')).toBeNull();
  expect(parseAmount('100 ml', 'g')).toBeNull();
  expect(parseAmount('-5', 'g')).toBeNull();
});

test('fractionOf rounds sensibly', () => {
  expect(fractionOf(600, 'ml', 0.5)).toBe(300);
  expect(fractionOf(1.7, 'kg', 0.25)).toBe(0.425);
  expect(fractionOf(333, 'g', 0.5)).toBe(167);
});

test('fractionOf never rounds a tiny amount down to nothing', () => {
  expect(fractionOf(1, 'g', 0.25)).toBe(1);
  expect(fractionOf(0.001, 'kg', 0.5)).toBe(0.001);
});
