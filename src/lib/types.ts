export type LocationKind = 'fridge' | 'freezer' | 'cupboard' | 'other';
export interface Location {
  id: string;
  name: string;
  kind: LocationKind;
  slug: string;
  sort_order: number;
  last_stocktake_at: string | null;
}

export type ExpiryKind = 'use_by' | 'best_before' | 'none';
export type ItemStatus = 'in_stock' | 'finished' | 'binned';
export interface Item {
  id: string;
  name: string;
  location_id: string | null;
  quantity: number;
  unit: string;
  expiry_date: string | null;
  expiry_kind: ExpiryKind;
  image_url: string | null;
  source: 'ocado' | 'manual';
  ocado_order_ref: string | null;
  barcode: string | null;
  needs_identify: boolean;
  category?: string | null;
  status: ItemStatus;
  created_at: string;
  updated_at: string;
}

export type EventAction = 'added' | 'used' | 'finished' | 'binned' | 'moved' | 'edited';
export interface ItemEvent {
  id: string;
  item_id: string;
  action: EventAction;
  amount: number | null;
  by_email: string | null;
  at: string;
}

export interface Meal {
  title: string;
  notes?: string;
  uses?: string[];
}
export interface MealDay {
  phil?: Meal;
  bethany?: Meal;
}
export interface MealPlan {
  id: string;
  week_start: string;
  days: Record<string, MealDay>;
  shopping_list: string[];
  notes: string | null;
  created_at: string;
  updated_at: string;
}
