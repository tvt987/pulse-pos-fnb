export type Language = 'vi' | 'en';
export type Currency = 'VND' | 'USD';
export type ThemeMode = 'dark' | 'light';
export type WorkspaceId = 'pos' | 'kds' | 'analytics' | 'menu-lab' | 'queue-lab';
export type BranchId = 'q1-nguyenhue' | 'q2-thaodien' | 'q7-phumyhung';

export type MenuCategory = 'all' | 'coffee' | 'matcha-coldbrew' | 'bakery' | 'brunch';
export type KitchenStation = 'barista' | 'kitchen';

export type TableKind = 'dine-in' | 'takeaway' | 'delivery';
export type TableStatus = 'available' | 'serving' | 'awaiting-payment';

export type KdsStatus = 'queued' | 'preparing' | 'ready' | 'served';
export type SlaTier = 'normal' | 'warning' | 'critical';

export type PaymentMethod = 'cash' | 'vietqr' | 'card';

export interface BilingualText {
  vi: string;
  en: string;
}

export interface ModifierOption {
  id: string;
  groupId: 'size' | 'ice-sugar' | 'addons' | 'prep';
  label: BilingualText;
  priceDeltaVnd: number;
  ingredientDeduction?: {
    ingredientId: string;
    amount: number;
  };
}

export interface RecipeIngredientUsage {
  ingredientId: string;
  amount: number;
}

export interface MenuItem {
  id: string;
  sku: string;
  category: Exclude<MenuCategory, 'all'>;
  station: KitchenStation;
  name: BilingualText;
  description: BilingualText;
  priceVnd: number;
  image: string;
  imageFocus?: string;
  prepMinutes: number;
  badge?: BilingualText;
  allowDrinkModifiers: boolean;
  allowKitchenModifiers: boolean;
  recipe: RecipeIngredientUsage[];
}

export interface OrderLine {
  lineId: string;
  menuItemId: string;
  sku: string;
  name: BilingualText;
  station: KitchenStation;
  basePriceVnd: number;
  quantity: number;
  modifiers: ModifierOption[];
  note: string;
  unitPriceVnd: number;
  lineTotalVnd: number;
}

export interface PromoCode {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minSubtotalVnd: number;
  label: BilingualText;
}

export interface TicketPricingSummary {
  subtotalVnd: number;
  discountVnd: number;
  appliedPromo: PromoCode | null;
  promoError?: 'invalid' | 'min-spend';
  taxableAmountVnd: number;
  vatEnabled: boolean;
  vatRate: number;
  vatVnd: number;
  grandTotalVnd: number;
  itemCount: number;
}

export interface TableSlot {
  id: string;
  code: string;
  label: BilingualText;
  zone: BilingualText;
  kind: TableKind;
  seats: number;
  status: TableStatus;
  seatedAtMs: number | null;
  guestCount: number;
  lines: OrderLine[];
  promoCode: string;
  vatEnabled: boolean;
  firedToKdsOrderCode: string | null;
  floorX?: number;
  floorZ?: number;
  rotationY?: number;
}

export interface KdsTicketItem {
  lineId: string;
  menuItemId: string;
  sku: string;
  name: BilingualText;
  station: KitchenStation;
  quantity: number;
  modifiers: BilingualText[];
  note: string;
  completed: boolean;
}

export type KdsSource = 'pos' | 'delivery' | 'table-qr';

export interface KdsTicket {
  id: string;
  orderCode: string;
  branchId: BranchId;
  tableId: string;
  tableLabel: BilingualText;
  channel: TableKind;
  source?: KdsSource;
  status: KdsStatus;
  createdAtMs: number;
  startedAtMs: number | null;
  readyAtMs: number | null;
  servedAtMs: number | null;
  items: KdsTicketItem[];
  priority: 'normal' | 'rush';
  isPaid: boolean;
}

export interface PaidOrderRecord {
  orderCode: string;
  branchId: BranchId;
  tableId: string;
  tableLabel: BilingualText;
  channel: TableKind;
  cashierName: string;
  paidAtMs: number;
  hourBucket: number;
  lines: OrderLine[];
  pricing: TicketPricingSummary;
  paymentMethod: PaymentMethod;
  amountTenderedVnd: number;
  changeDueVnd: number;
  prepDurationSeconds: number | null;
  slaMet: boolean;
  orderMemo?: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: BilingualText;
  category: 'coffee-bar' | 'dairy-alt' | 'bakery' | 'kitchen';
  unit: string;
  openingStock: number;
  currentStock: number;
  lowThreshold: number;
  criticalThreshold: number;
  restockStep: number;
  unitCostVnd: number;
}

export interface HourlyRevenueSeed {
  hour: number;
  revenueVnd: number;
  orders: number;
}

export interface BranchProfile {
  id: BranchId;
  shortCode: string;
  name: BilingualText;
  address: string;
  phone: string;
  cashierName: string;
  bankCode: string;
  bankBin: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  taxId: string;
  shiftStartHour: number;
  hourlySeed: HourlyRevenueSeed[];
}

export interface BranchState {
  branchId: BranchId;
  tables: TableSlot[];
  kdsTickets: KdsTicket[];
  paidOrders: PaidOrderRecord[];
  inventory: InventoryItem[];
  orderSeq: number;
}
