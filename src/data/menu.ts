import type { MenuItem, ModifierOption, PromoCode } from '../types/pos';

export const DRINK_SIZE_MODIFIERS: ModifierOption[] = [
  {
    id: 'size-m',
    groupId: 'size',
    label: { vi: 'Size M (Tiêu chuẩn)', en: 'Size M (Regular)' },
    priceDeltaVnd: 0,
  },
  {
    id: 'size-l',
    groupId: 'size',
    label: { vi: 'Size L (+10K)', en: 'Size L (+10K)' },
    priceDeltaVnd: 10000,
    ingredientDeduction: { ingredientId: 'ing-oat-milk', amount: 60 },
  },
];

export const DRINK_ICE_SUGAR_MODIFIERS: ModifierOption[] = [
  {
    id: 'ice-std',
    groupId: 'ice-sugar',
    label: { vi: 'Đá & Đường tiêu chuẩn', en: 'Standard Ice & Sugar' },
    priceDeltaVnd: 0,
  },
  {
    id: 'ice-less',
    groupId: 'ice-sugar',
    label: { vi: 'Ít đá', en: 'Less Ice' },
    priceDeltaVnd: 0,
  },
  {
    id: 'sugar-50',
    groupId: 'ice-sugar',
    label: { vi: 'Ít đường (50%)', en: 'Less Sugar (50%)' },
    priceDeltaVnd: 0,
  },
  {
    id: 'sugar-0',
    groupId: 'ice-sugar',
    label: { vi: 'Không đường (0%)', en: 'Zero Sugar (0%)' },
    priceDeltaVnd: 0,
  },
];

export const DRINK_ADDON_MODIFIERS: ModifierOption[] = [
  {
    id: 'addon-oat',
    groupId: 'addons',
    label: { vi: 'Sữa Yến Mạch Barista', en: 'Barista Oat Milk' },
    priceDeltaVnd: 12000,
    ingredientDeduction: { ingredientId: 'ing-oat-milk', amount: 160 },
  },
  {
    id: 'addon-shot',
    groupId: 'addons',
    label: { vi: 'Extra Shot Arabica', en: 'Extra Espresso Shot' },
    priceDeltaVnd: 15000,
    ingredientDeduction: { ingredientId: 'ing-beans', amount: 18 },
  },
  {
    id: 'addon-salt-cream',
    groupId: 'addons',
    label: { vi: 'Kem Muối Himalaya', en: 'Sea Salt Cream Foam' },
    priceDeltaVnd: 10000,
    ingredientDeduction: { ingredientId: 'ing-cream', amount: 45 },
  },
];

export const KITCHEN_PREP_MODIFIERS: ModifierOption[] = [
  {
    id: 'prep-warm',
    groupId: 'prep',
    label: { vi: 'Làm nóng giòn tại lò', en: 'Oven Warmed & Crisp' },
    priceDeltaVnd: 0,
  },
  {
    id: 'prep-no-chili',
    groupId: 'prep',
    label: { vi: 'Không sốt ớt giòn', en: 'No Chili Crisp' },
    priceDeltaVnd: 0,
  },
  {
    id: 'prep-extra-egg',
    groupId: 'prep',
    label: { vi: 'Thêm 1 Trứng Chần Hữu Cơ', en: 'Extra Organic Poached Egg' },
    priceDeltaVnd: 22000,
    ingredientDeduction: { ingredientId: 'ing-eggs', amount: 1 },
  },
  {
    id: 'prep-butter',
    groupId: 'prep',
    label: { vi: 'Thêm Bơ Pháp Isigny', en: 'Side Isigny French Butter' },
    priceDeltaVnd: 15000,
    ingredientDeduction: { ingredientId: 'ing-cream', amount: 30 },
  },
];

export const ALL_MODIFIERS: ModifierOption[] = [
  ...DRINK_SIZE_MODIFIERS,
  ...DRINK_ICE_SUGAR_MODIFIERS,
  ...DRINK_ADDON_MODIFIERS,
  ...KITCHEN_PREP_MODIFIERS,
];

export const PROMO_CODES: PromoCode[] = [
  {
    code: 'PULSE10',
    type: 'percent',
    value: 10,
    minSubtotalVnd: 50000,
    label: { vi: 'Giảm 10% thành viên Pulse', en: '10% Pulse Member Discount' },
  },
  {
    code: 'MORNING20K',
    type: 'fixed',
    value: 20000,
    minSubtotalVnd: 100000,
    label: { vi: 'Giảm 20.000₫ đơn từ 100K', en: '20,000₫ off orders ≥ 100K' },
  },
];

export const MENU_ITEMS: MenuItem[] = [
  {
    id: 'item-flat-white',
    sku: 'CF-01',
    category: 'coffee',
    station: 'barista',
    name: { vi: 'Flat White Arabica Cầu Đất', en: 'Cau Dat Arabica Flat White' },
    description: {
      vi: 'Double ristretto rang vừa cùng lớp microfoam mịn như lụa.',
      en: 'Medium-roast double ristretto folded into velvety microfoam.',
    },
    priceVnd: 68000,
    image: './media/espresso-latte.webp',
    imageFocus: 'object-center',
    prepMinutes: 2.5,
    badge: { vi: 'Bán Chạy', en: 'Bestseller' },
    allowDrinkModifiers: true,
    allowKitchenModifiers: false,
    recipe: [
      { ingredientId: 'ing-beans', amount: 20 },
      { ingredientId: 'ing-oat-milk', amount: 140 },
    ],
  },
  {
    id: 'item-velvet-latte',
    sku: 'CF-02',
    category: 'coffee',
    station: 'barista',
    name: { vi: 'Artisan Rosetta Latte', en: 'Artisan Rosetta Latte' },
    description: {
      vi: 'Cà phê đặc sản chiết xuất áp suất 9-bar, hậu vị caramel & hạt phỉ.',
      en: '9-bar specialty extraction with toasted caramel & hazelnut finish.',
    },
    priceVnd: 72000,
    image: './media/espresso-latte.webp',
    imageFocus: 'object-[50%_40%]',
    prepMinutes: 3,
    badge: { vi: 'Signature', en: 'Signature' },
    allowDrinkModifiers: true,
    allowKitchenModifiers: false,
    recipe: [
      { ingredientId: 'ing-beans', amount: 18 },
      { ingredientId: 'ing-oat-milk', amount: 180 },
    ],
  },
  {
    id: 'item-salted-espresso',
    sku: 'CF-03',
    category: 'coffee',
    station: 'barista',
    name: { vi: 'Espresso Kem Muối Biển', en: 'Himalayan Sea-Salt Espresso' },
    description: {
      vi: 'Espresso đậm vị phủ lớp kem muối hồng đánh bông lạnh.',
      en: 'Bold single-origin espresso crowned with whipped pink-salt cream.',
    },
    priceVnd: 65000,
    image: './media/espresso-latte.webp',
    imageFocus: 'object-[50%_62%]',
    prepMinutes: 2.5,
    allowDrinkModifiers: true,
    allowKitchenModifiers: false,
    recipe: [
      { ingredientId: 'ing-beans', amount: 18 },
      { ingredientId: 'ing-cream', amount: 55 },
    ],
  },
  {
    id: 'item-dirty-matcha',
    sku: 'MC-01',
    category: 'matcha-coldbrew',
    station: 'barista',
    name: { vi: 'Dirty Matcha Uji Cold Brew', en: 'Triple-Layer Uji Matcha Cold Brew' },
    description: {
      vi: 'Ba tầng Matcha Uji Nhật Bản, sữa yến mạch và Cold Brew ủ 16 giờ.',
      en: 'Three layers of ceremonial Uji matcha, oat milk & 16h cold brew.',
    },
    priceVnd: 85000,
    image: './media/matcha-coldbrew.webp',
    imageFocus: 'object-center',
    prepMinutes: 3,
    badge: { vi: 'Top 1', en: 'Top Pick' },
    allowDrinkModifiers: true,
    allowKitchenModifiers: false,
    recipe: [
      { ingredientId: 'ing-matcha', amount: 5 },
      { ingredientId: 'ing-oat-milk', amount: 150 },
      { ingredientId: 'ing-beans', amount: 16 },
    ],
  },
  {
    id: 'item-matcha-oat',
    sku: 'MC-02',
    category: 'matcha-coldbrew',
    station: 'barista',
    name: { vi: 'Matcha Uji Sữa Yến Mạch', en: 'Ceremonial Matcha Oat Latte' },
    description: {
      vi: 'Bột trà xanh thu hoạch vụ đầu đánh chổi chasen thủ công.',
      en: 'First-harvest Kyoto matcha hand-whisked over chilled Barista Oat.',
    },
    priceVnd: 78000,
    image: './media/matcha-coldbrew.webp',
    imageFocus: 'object-[50%_75%]',
    prepMinutes: 2.5,
    allowDrinkModifiers: true,
    allowKitchenModifiers: false,
    recipe: [
      { ingredientId: 'ing-matcha', amount: 6 },
      { ingredientId: 'ing-oat-milk', amount: 180 },
    ],
  },
  {
    id: 'item-citrus-coldbrew',
    sku: 'MC-03',
    category: 'matcha-coldbrew',
    station: 'barista',
    name: { vi: 'Cold Brew Cam Sành Mật Ong', en: 'Yirgacheffe Citrus Cold Brew' },
    description: {
      vi: 'Hạt Ethiopia ủ lạnh 16 tiếng kết hợp cam sành tươi & mật hoa.',
      en: '16-hour Ethiopian Yirgacheffe steep infused with fresh citrus honey.',
    },
    priceVnd: 70000,
    image: './media/matcha-coldbrew.webp',
    imageFocus: 'object-[50%_22%]',
    prepMinutes: 2,
    allowDrinkModifiers: true,
    allowKitchenModifiers: false,
    recipe: [
      { ingredientId: 'ing-beans', amount: 24 },
    ],
  },
  {
    id: 'item-croissant',
    sku: 'BK-01',
    category: 'bakery',
    station: 'kitchen',
    name: { vi: 'Croissant Bơ Pháp Isigny', en: 'Isigny Butter Croissant' },
    description: {
      vi: '27 lớp bột ngàn lớp cán tay, nướng tươi mỗi 06:00 sáng.',
      en: '27-layer hand-laminated AOP butter pastry baked fresh at 06:00.',
    },
    priceVnd: 58000,
    image: './media/croissant-pastry.webp',
    imageFocus: 'object-[70%_45%]',
    prepMinutes: 2,
    badge: { vi: 'Mới Ra Lò', en: 'Fresh Bake' },
    allowDrinkModifiers: false,
    allowKitchenModifiers: true,
    recipe: [
      { ingredientId: 'ing-croissant', amount: 1 },
    ],
  },
  {
    id: 'item-pain-suisse',
    sku: 'BK-02',
    category: 'bakery',
    station: 'kitchen',
    name: { vi: 'Pain Suisse Hạt Dẻ Cười', en: 'Sicilian Pistachio Pain Suisse' },
    description: {
      vi: 'Nhân kem hạt dẻ cười Sicily rang bùi phủ hạt giòn nướng vàng.',
      en: 'Crisp laminated brioche filled with roasted Sicilian pistachio cream.',
    },
    priceVnd: 75000,
    image: './media/croissant-pastry.webp',
    imageFocus: 'object-[32%_55%]',
    prepMinutes: 2.5,
    badge: { vi: 'Bán Chạy', en: 'Bestseller' },
    allowDrinkModifiers: false,
    allowKitchenModifiers: true,
    recipe: [
      { ingredientId: 'ing-croissant', amount: 1 },
      { ingredientId: 'ing-pistachio', amount: 35 },
    ],
  },
  {
    id: 'item-kouign-amann',
    sku: 'BK-03',
    category: 'bakery',
    station: 'kitchen',
    name: { vi: 'Kouign-Amann Caramel Muối', en: 'Salted Caramel Kouign-Amann' },
    description: {
      vi: 'Bánh bơ Breton giòn rụm lớp đường caramel cháy nhẹ chuẩn Pháp.',
      en: 'Caramelized Breton folded butter pastry with flaky sea-salt crust.',
    },
    priceVnd: 66000,
    image: './media/croissant-pastry.webp',
    imageFocus: 'object-center',
    prepMinutes: 2,
    allowDrinkModifiers: false,
    allowKitchenModifiers: true,
    recipe: [
      { ingredientId: 'ing-croissant', amount: 1 },
      { ingredientId: 'ing-cream', amount: 25 },
    ],
  },
  {
    id: 'item-salmon-tartine',
    sku: 'BR-01',
    category: 'brunch',
    station: 'kitchen',
    name: { vi: 'Sourdough Cá Hồi & Trứng Chần', en: 'Smoked Salmon Avocado Tartine' },
    description: {
      vi: 'Sourdough nướng bơ, bơ sáp cắt lát, cá hồi Na Uy, trứng chần & dầu ớt.',
      en: 'Country sourdough, fanned avocado, smoked salmon, poached egg & chili crisp.',
    },
    priceVnd: 165000,
    image: './media/brunch-plate.webp',
    imageFocus: 'object-center',
    prepMinutes: 5.5,
    badge: { vi: 'Chef Pick', en: 'Chef Pick' },
    allowDrinkModifiers: false,
    allowKitchenModifiers: true,
    recipe: [
      { ingredientId: 'ing-sourdough', amount: 2 },
      { ingredientId: 'ing-salmon', amount: 75 },
      { ingredientId: 'ing-eggs', amount: 1 },
    ],
  },
  {
    id: 'item-avo-feta',
    sku: 'BR-02',
    category: 'brunch',
    station: 'kitchen',
    name: { vi: 'Tartine Bơ Sáp & Phô Mai Feta', en: 'Smashed Avo & Whipped Feta Toast' },
    description: {
      vi: 'Bánh mì lên men tự nhiên, bơ nghiền chanh vàng, feta đánh bông & rau thơm.',
      en: 'Artisan sourdough, lemon smashed avocado, whipped feta & micro-herbs.',
    },
    priceVnd: 135000,
    image: './media/brunch-plate.webp',
    imageFocus: 'object-[40%_60%]',
    prepMinutes: 4.5,
    allowDrinkModifiers: false,
    allowKitchenModifiers: true,
    recipe: [
      { ingredientId: 'ing-sourdough', amount: 2 },
      { ingredientId: 'ing-eggs', amount: 1 },
    ],
  },
  {
    id: 'item-bistro-platter',
    sku: 'BR-03',
    category: 'brunch',
    station: 'kitchen',
    name: { vi: 'Big Bistro Brunch Platter', en: 'All-Day Bistro Brunch Platter' },
    description: {
      vi: '2 trứng chần hữu cơ, cá hồi xông khói, bánh sourdough & mini croissant.',
      en: '2 organic poached eggs, smoked salmon, charred sourdough & mini croissant.',
    },
    priceVnd: 195000,
    image: './media/brunch-plate.webp',
    imageFocus: 'object-[60%_45%]',
    prepMinutes: 6,
    badge: { vi: 'Combo', en: 'Hearty' },
    allowDrinkModifiers: false,
    allowKitchenModifiers: true,
    recipe: [
      { ingredientId: 'ing-sourdough', amount: 2 },
      { ingredientId: 'ing-salmon', amount: 90 },
      { ingredientId: 'ing-eggs', amount: 2 },
      { ingredientId: 'ing-croissant', amount: 1 },
    ],
  },
];

export const MENU_MAP: Record<string, MenuItem> = Object.fromEntries(
  MENU_ITEMS.map((item) => [item.id, item])
);
