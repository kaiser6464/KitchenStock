export interface Recipe {
  intro: string[];
  ingredients: string[];
  steps: string[];
  tips: string[];
}

const NEED = /^(you need|ingredients)\s*:?$/i;
const METHOD = /^(method|steps)\s*:?$/i;
const NUMBERED = /^\d+\s*[.)]\s*(.+)$/;
const BULLET = /^[•\-*·]\s*(.+)$/;

/** Reads the "You need: / Method:" layout Claude writes into a meal's notes. Anything else ends up in intro. */
export function parseRecipe(notes?: string | null): Recipe {
  const r: Recipe = { intro: [], ingredients: [], steps: [], tips: [] };
  if (!notes) return r;
  let state: 'intro' | 'need' | 'method' | 'tips' = 'intro';
  let gap = false; // a blank line since the last step
  for (const raw of notes.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { if (state === 'method' && r.steps.length) gap = true; continue; }
    if (NEED.test(line)) { state = 'need'; continue; }
    if (METHOD.test(line)) { state = 'method'; gap = false; continue; }
    const num = NUMBERED.exec(line);
    if (num && state !== 'tips') { state = 'method'; r.steps.push(num[1].trim()); gap = false; continue; }
    const bullet = BULLET.exec(line);
    if (state === 'intro' || state === 'need') {
      if (bullet || state === 'need') { state = 'need'; r.ingredients.push((bullet ? bullet[1] : line).trim()); }
      else r.intro.push(line);
      continue;
    }
    if (state === 'method') {
      if (!r.steps.length) { r.steps.push(bullet ? bullet[1].trim() : line); continue; }
      if (!gap) { r.steps[r.steps.length - 1] += ' ' + line; continue; }
      state = 'tips';
    }
    r.tips.push(bullet ? bullet[1].trim() : line);
  }
  return r;
}
