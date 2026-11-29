import { render } from '@testing-library/react';
import { vi } from 'vitest';
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null }));
import ItemPhoto, { CATEGORY_ICON } from './ItemPhoto';

test('without a photo, the food-type icon shows in its own colour', () => {
  const { container } = render(<ItemPhoto src={null} category="dairy" />);
  const tile = container.querySelector('.photo.placeholder')!;
  expect(tile.className).toContain('cat-dairy');
  expect(tile.querySelector('svg')).not.toBeNull();
});

test('every food type has an icon', () => {
  for (const c of ['dairy','meat','fish','veg','fruit','bakery','frozen','tins','dry_goods','snacks','desserts','drinks','ready_meals','sauces_spices','breakfast','other']) {
    expect(CATEGORY_ICON[c]).toBeTruthy();
  }
});
