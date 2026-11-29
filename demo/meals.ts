export * from '../src/lib/meals';
const plan = { id: 'p', week_start: '2026-11-30', notes: 'Carnivore at about 1,400 kcal a day, plus four quick veggie dinners.', created_at: '', updated_at: '', shopping_list: ['Butter', 'Vegetarian gravy granules'],
  days: { '2026-11-30': { note: 'Tonight, move to the fridge: 1 chicken breast (Tue lunch)',
    phil: { breakfast: { title: '3 scrambled eggs + 2 bacon', kcal: 430, notes: 'Cook the eggs in a knob of butter' }, lunch: { title: 'Beef burger + fried egg', kcal: 370 }, dinner: { title: 'Pork shoulder steak', kcal: 400, notes: 'Fry or grill' }, snacks: { title: 'Pork scratchings bag + 2 boiled eggs', kcal: 250 } },
    bethany: { dinner: { title: 'Creamy spinach & tomato gnocchi', notes: '15 min\n\nYou need:\n• Half the 500g pack of gnocchi\n• Cherry tomatoes\n• Frozen spinach\n• Soft cheese' } } } } };
export const getPlan = async (w: string) => (w === '2026-11-30' ? plan : null);
export const setMeal = async () => plan;
export const listFavourites = async () => [{ id: 'f1', title: 'Shakshuka with feta', notes: '30 min', kcal: null, slot: 'dinner', who: 'bethany' }, { id: 'f2', title: 'Paneer tikka masala', notes: '25 min', kcal: null, slot: 'dinner', who: 'bethany' }];
export const addFavourite = async () => ({ id: 'x' });
export const removeFavourite = async () => {};
