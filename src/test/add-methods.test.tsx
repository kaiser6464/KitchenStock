import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';
import { item, loc } from './fixtures';

const m = vi.hoisted(() => ({
  listLocations: vi.fn(), listItems: vi.fn(), saveItem: vi.fn(), createItem: vi.fn(), getItem: vi.fn(), setItemPhoto: vi.fn(),
  currentMealPlan: vi.fn(), moveItem: vi.fn(), useAmount: vi.fn(), markFinished: vi.fn(), markBinned: vi.fn(),
  saveLocation: vi.fn(), deleteLocation: vi.fn(), reorderLocations: vi.fn(),
}));
vi.mock('../lib/stock', () => m);
const ph = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null, uploadItemPhoto: ph.upload }));
const idf = vi.hoisted(() => ({ identifyPhoto: vi.fn() }));
vi.mock('../lib/identify', () => idf);
const bc = vi.hoisted(() => ({ lookupBarcode: vi.fn(), rememberProduct: vi.fn() }));
vi.mock('../lib/barcode', () => bc);
const nfc = vi.hoisted(() => ({ canWriteNfc: vi.fn(), writeSticker: vi.fn() }));
vi.mock('../lib/nfc', () => nfc);
vi.mock('../components/BarcodeScanner', () => ({
  default: ({ onDetected }: { onDetected(code: string): void }) => <button onClick={() => onDetected('5010')}>fake scan</button>,
}));
vi.mock('../lib/supabase', () => ({ supabase: { auth: { signOut: vi.fn() } }, NFC_BASE: 'https://kaiser6464.github.io/KitchenStock/#/c/' }));

import AddSheet from '../components/AddSheet';
import ScanAdd from '../pages/ScanAdd';
import PhotoAdd from '../pages/PhotoAdd';
import ItemForm from '../pages/ItemForm';
import Home from '../pages/Home';
import Settings from '../pages/Settings';

beforeEach(() => {
  vi.clearAllMocks();
  m.listLocations.mockResolvedValue([loc({}), loc({ id: 'l8', name: 'Tin Cupboard', slug: 'tin-cupboard' })]);
  m.listItems.mockResolvedValue([]);
  m.currentMealPlan.mockResolvedValue(null);
  m.saveItem.mockResolvedValue({ id: 'new1', name: 'x' });
  ph.upload.mockResolvedValue('storage:new1.jpg');
  m.createItem.mockImplementation(async (i: object) => i);
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:x');
  globalThis.URL.revokeObjectURL = vi.fn();
});

function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname}{l.search}</p>; }

test('the + button offers scan, photo and type, keeping the current space', async () => {
  render(<MemoryRouter initialEntries={['/c/tin-cupboard']}><AddSheet /><Routes><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
  await userEvent.click(screen.getByRole('button', { name: /add item/i }));
  expect(screen.getByRole('link', { name: /scan barcode/i })).toHaveAttribute('href', '/add/scan?space=tin-cupboard');
  expect(screen.getByRole('link', { name: /take a photo/i })).toHaveAttribute('href', '/add/photo?space=tin-cupboard');
  expect(screen.getByRole('link', { name: /type it in/i })).toHaveAttribute('href', '/item/new?space=tin-cupboard');
  expect(screen.getByRole('link', { name: /scan a receipt/i })).toHaveAttribute('href', '/add/receipt');
});

const flow = (start: string) => render(<MemoryRouter initialEntries={[start]}><Routes>
  <Route path="/add/scan" element={<ScanAdd />} /><Route path="/add/photo" element={<PhotoAdd />} />
  <Route path="/item/new" element={<ItemForm />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter>);

test('scan: a known product opens the form filled in, with its barcode', async () => {
  bc.lookupBarcode.mockResolvedValue({ barcode: '5010', name: 'Ocado Double Cream', quantity: 600, unit: 'ml', image_url: 'https://img/off.jpg', source: 'openfoodfacts' });
  flow('/add/scan?space=fridge');
  await userEvent.click(await screen.findByRole('button', { name: 'fake scan' }));
  expect(await screen.findByLabelText(/^name/i)).toHaveValue('Ocado Double Cream');
  expect(screen.getByLabelText(/quantity/i)).toHaveValue(600);
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ocado Double Cream', unit: 'ml', barcode: '5010', image_url: 'https://img/off.jpg', location_id: 'l1' }));
});

test('scan: an unknown product is typed once and remembered', async () => {
  bc.lookupBarcode.mockResolvedValue(null);
  flow('/add/scan');
  await userEvent.click(await screen.findByRole('button', { name: 'fake scan' }));
  expect(await screen.findByText(/new product/i)).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText(/^name/i), 'Farm Shop Bread');
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  await waitFor(() => expect(bc.rememberProduct).toHaveBeenCalledWith(expect.objectContaining({ barcode: '5010', name: 'Farm Shop Bread', source: 'manual' })));
});

const snap = async (container: HTMLElement) =>
  userEvent.upload(container.querySelector('input[type=file]') as HTMLInputElement, new File(['x'], 'a.jpg', { type: 'image/jpeg' }));

test('photo: a recognised product opens the form filled in, including the date', async () => {
  idf.identifyPhoto.mockResolvedValue({ ok: true, item: { name: 'Heinz Baked Beans', quantity: 415, unit: 'g', expiry_date: '2027-03-31', expiry_kind: 'best_before' }, confidence: 0.9 });
  const { container } = flow('/add/photo?space=tin-cupboard');
  await snap(container);
  expect(await screen.findByLabelText(/^name/i)).toHaveValue('Heinz Baked Beans');
  expect(screen.getByLabelText(/expiry date/i)).toHaveValue('2027-03-31');
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  await waitFor(() => expect(m.setItemPhoto).toHaveBeenCalledWith('new1', 'storage:new1.jpg'));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Heinz Baked Beans', location_id: 'l8' }));
});

test('photo: not recognised → saved to To identify with the photo', async () => {
  idf.identifyPhoto.mockResolvedValue({ ok: false, reason: 'unsure' });
  const { container } = flow('/add/photo?space=tin-cupboard');
  await snap(container);
  expect(await screen.findByText(/saved to “to identify”/i)).toBeInTheDocument();
  expect(m.createItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Unidentified item', needs_identify: true, location_id: 'l8', image_url: 'storage:new1.jpg' }));
});

test('home lists items waiting to be identified', async () => {
  m.listItems.mockResolvedValue([item({ id: 'u', name: 'Unidentified item', needs_identify: true })]);
  render(<MemoryRouter><Home today={new Date('2026-11-29T10:00:00')} /></MemoryRouter>);
  expect(await screen.findByText('To identify (1)')).toBeInTheDocument();
});

test('settings writes a sticker when the phone supports it', async () => {
  nfc.canWriteNfc.mockReturnValue(true);
  nfc.writeSticker.mockResolvedValue(undefined);
  m.listLocations.mockResolvedValue([loc({ id: 'l9', name: 'Bread Bin', slug: 'bread-bin' })]);
  render(<MemoryRouter><Settings /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: /write sticker for bread bin/i }));
  expect(nfc.writeSticker).toHaveBeenCalledWith('https://kaiser6464.github.io/KitchenStock/#/c/bread-bin', expect.any(AbortSignal));
  const sheet = await screen.findByRole('dialog', { name: /write sticker/i });
  expect(within(sheet).getByText(/sticker written for bread bin/i)).toBeInTheDocument();
  await userEvent.click(within(sheet).getByRole('button', { name: /done/i }));
  expect(screen.queryByRole('dialog', { name: /write sticker/i })).not.toBeInTheDocument();
});

test('while writing, a sheet says what to do and Cancel stops it', async () => {
  nfc.canWriteNfc.mockReturnValue(true);
  let signal!: AbortSignal;
  nfc.writeSticker.mockImplementation((_u: string, s: AbortSignal) => { signal = s; return new Promise(() => {}); });
  m.listLocations.mockResolvedValue([loc({ id: 'l9', name: 'Bread Bin', slug: 'bread-bin' })]);
  render(<MemoryRouter><Settings /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: /write sticker for bread bin/i }));
  const sheet = await screen.findByRole('dialog', { name: /write sticker/i });
  expect(within(sheet).getByText(/hold the back of your phone to the bread bin sticker/i)).toBeInTheDocument();
  await userEvent.click(within(sheet).getByRole('button', { name: /cancel/i }));
  expect(signal.aborted).toBe(true);
  expect(screen.queryByRole('dialog', { name: /write sticker/i })).not.toBeInTheDocument();
});

test('settings explains when stickers can’t be written here', async () => {
  nfc.canWriteNfc.mockReturnValue(false);
  render(<MemoryRouter><Settings /></MemoryRouter>);
  await screen.findAllByRole('button', { name: /nfc link/i });
  expect(screen.getByText(/open the app in chrome on android/i)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /write sticker/i })).not.toBeInTheDocument();
});
