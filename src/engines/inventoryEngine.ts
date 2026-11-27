import type {
  BilingualText,
  BranchProfile,
  InventoryItem,
  Language,
  MenuItem,
  OrderLine,
} from '../types/pos';

export type StockStatus = 'ok' | 'low' | 'critical';

export function getStockStatus(item: InventoryItem): StockStatus {
  if (item.currentStock <= item.criticalThreshold) return 'critical';
  if (item.currentStock <= item.lowThreshold) return 'low';
  return 'ok';
}

export function calculateOrderIngredientUsage(
  lines: OrderLine[],
  menuMap: Record<string, MenuItem>
): Record<string, number> {
  const usage: Record<string, number> = {};

  for (const line of lines) {
    const item = menuMap[line.menuItemId];
    if (item) {
      for (const req of item.recipe) {
        usage[req.ingredientId] = (usage[req.ingredientId] ?? 0) + req.amount * line.quantity;
      }
    }

    for (const mod of line.modifiers) {
      if (mod.ingredientDeduction) {
        const { ingredientId, amount } = mod.ingredientDeduction;
        usage[ingredientId] = (usage[ingredientId] ?? 0) + amount * line.quantity;
      }
    }
  }

  return usage;
}

export interface InventoryDeductionResult {
  updatedInventory: InventoryItem[];
  deductedMap: Record<string, number>;
  lowStockAlerts: InventoryItem[];
}

export function deductInventoryForOrder(
  inventory: InventoryItem[],
  lines: OrderLine[],
  menuMap: Record<string, MenuItem>
): InventoryDeductionResult {
  const deductedMap = calculateOrderIngredientUsage(lines, menuMap);

  const updatedInventory = inventory.map((item) => {
    const delta = deductedMap[item.id] ?? 0;
    if (delta <= 0) return item;
    return {
      ...item,
      currentStock: Math.max(0, Math.round(item.currentStock - delta)),
    };
  });

  const lowStockAlerts = getLowStockAlerts(updatedInventory);

  return {
    updatedInventory,
    deductedMap,
    lowStockAlerts,
  };
}

export function restockInventoryItem(
  inventory: InventoryItem[],
  ingredientId: string,
  customAmount?: number
): InventoryItem[] {
  return inventory.map((item) => {
    if (item.id !== ingredientId) return item;
    const add = customAmount ?? item.restockStep;
    const nextStock = item.currentStock + Math.max(0, Math.round(add));
    return {
      ...item,
      currentStock: nextStock,
      openingStock: Math.max(item.openingStock, nextStock),
    };
  });
}

export function getLowStockAlerts(inventory: InventoryItem[]): InventoryItem[] {
  return inventory.filter((item) => getStockStatus(item) !== 'ok');
}

export function getShiftUsageAmount(item: InventoryItem): number {
  return Math.max(0, item.openingStock - item.currentStock);
}

export function getStockPercentage(item: InventoryItem): number {
  if (item.openingStock <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((item.currentStock / item.openingStock) * 100)));
}

export interface PurchaseOrderLine {
  ingredientId: string;
  sku: string;
  name: BilingualText;
  category: InventoryItem['category'];
  unit: string;
  currentStock: number;
  lowThreshold: number;
  criticalThreshold: number;
  status: Exclude<StockStatus, 'ok'>;
  priority: 'URGENT' | 'REORDER';
  orderQuantity: number;
  unitCostVnd: number;
  estimatedCostVnd: number;
}

export interface PurchaseOrderDocument {
  poNumber: string;
  generatedAtIso: string;
  branchShortCode: string;
  branchName: BilingualText;
  branchAddress: string;
  bankSummary: string;
  lines: PurchaseOrderLine[];
  totalLines: number;
  criticalCount: number;
  totalEstimatedCostVnd: number;
}

export function buildRestockPurchaseOrder(
  branch: BranchProfile,
  inventory: InventoryItem[],
  nowMs = Date.now()
): PurchaseOrderDocument {
  const dateObj = new Date(nowMs);
  const stamp = [
    dateObj.getUTCFullYear(),
    String(dateObj.getUTCMonth() + 1).padStart(2, '0'),
    String(dateObj.getUTCDate()).padStart(2, '0'),
  ].join('');

  const lowItems = getLowStockAlerts(inventory);
  const lines: PurchaseOrderLine[] = lowItems
    .map((item) => {
      const status = getStockStatus(item) as Exclude<StockStatus, 'ok'>;
      const multiplier = status === 'critical' ? 2 : 1;
      const orderQuantity = Math.max(item.restockStep, item.restockStep * multiplier);
      const estimatedCostVnd = orderQuantity * item.unitCostVnd;

      return {
        ingredientId: item.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        unit: item.unit,
        currentStock: item.currentStock,
        lowThreshold: item.lowThreshold,
        criticalThreshold: item.criticalThreshold,
        status,
        priority: status === 'critical' ? ('URGENT' as const) : ('REORDER' as const),
        orderQuantity,
        unitCostVnd: item.unitCostVnd,
        estimatedCostVnd,
      };
    })
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'critical' ? -1 : 1;
      return b.estimatedCostVnd - a.estimatedCostVnd;
    });

  const criticalCount = lines.filter((l) => l.status === 'critical').length;
  const totalEstimatedCostVnd = lines.reduce((sum, l) => sum + l.estimatedCostVnd, 0);

  return {
    poNumber: `PO-${branch.shortCode}-${stamp}`,
    generatedAtIso: dateObj.toISOString(),
    branchShortCode: branch.shortCode,
    branchName: branch.name,
    branchAddress: branch.address,
    bankSummary: `${branch.bankName} (${branch.bankBin}) · ${branch.bankAccountNo} · ${branch.bankAccountName}`,
    lines,
    totalLines: lines.length,
    criticalCount,
    totalEstimatedCostVnd,
  };
}

function escapePoCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+@]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function generatePurchaseOrderCsv(po: PurchaseOrderDocument): string {
  const rows: string[] = [
    [
      'PO_Number',
      'Branch',
      'SKU',
      'Ingredient_VI',
      'Ingredient_EN',
      'Priority',
      'Current_Stock',
      'Reorder_Threshold',
      'Recommended_Order_Qty',
      'Unit',
      'Unit_Cost_VND',
      'Estimated_Total_VND',
    ].join(','),
  ];

  for (const line of po.lines) {
    rows.push(
      [
        escapePoCsvCell(po.poNumber),
        escapePoCsvCell(po.branchShortCode),
        escapePoCsvCell(line.sku),
        escapePoCsvCell(line.name.vi),
        escapePoCsvCell(line.name.en),
        line.priority,
        line.currentStock,
        line.lowThreshold,
        line.orderQuantity,
        line.unit,
        line.unitCostVnd,
        line.estimatedCostVnd,
      ].join(',')
    );
  }

  rows.push(
    [
      escapePoCsvCell(po.poNumber),
      escapePoCsvCell(po.branchShortCode),
      'TOTAL',
      escapePoCsvCell(`Tổng cộng (${po.totalLines} mã nguyên liệu)`),
      escapePoCsvCell(`Total (${po.totalLines} low-stock SKUs)`),
      po.criticalCount > 0 ? 'URGENT' : 'REORDER',
      '',
      '',
      '',
      '',
      '',
      po.totalEstimatedCostVnd,
    ].join(',')
  );

  return `\uFEFF${rows.join('\n')}\n`;
}

export function generatePurchaseOrderMarkdown(
  po: PurchaseOrderDocument,
  lang: Language
): string {
  const title =
    lang === 'vi'
      ? `# PHIẾU ĐỀ XUẤT NHẬP KHO TỰ ĐỘNG · ${po.poNumber}`
      : `# AUTO-GENERATED RESTOCK PURCHASE ORDER · ${po.poNumber}`;

  const headerLines =
    lang === 'vi'
      ? [
          title,
          '',
          `- **Chi nhánh:** ${po.branchName.vi} (\`${po.branchShortCode}\`)`,
          `- **Địa chỉ nhận hàng:** ${po.branchAddress}`,
          `- **Thời điểm lập phiếu:** ${po.generatedAtIso}`,
          `- **Thanh toán VietQR:** ${po.bankSummary}`,
          `- **Tổng số mã dưới ngưỡng:** ${po.totalLines} (${po.criticalCount} cảnh báo đỏ)`,
          `- **Dự toán chi phí nhập hàng:** **${po.totalEstimatedCostVnd.toLocaleString('vi-VN')}₫**`,
          '',
          '| SKU | Nguyên Liệu | Mức Ưu Tiên | Tồn Hiện Tại | Ngưỡng Nhập | SL Đề Xuất | Đơn Giá (VNĐ) | Thành Tiền (VNĐ) |',
          '| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: |',
        ]
      : [
          title,
          '',
          `- **Branch:** ${po.branchName.en} (\`${po.branchShortCode}\`)`,
          `- **Delivery Address:** ${po.branchAddress}`,
          `- **Generated At:** ${po.generatedAtIso}`,
          `- **Settlement VietQR:** ${po.bankSummary}`,
          `- **Low-Stock Line Items:** ${po.totalLines} (${po.criticalCount} critical)`,
          `- **Estimated Total Cost:** **${po.totalEstimatedCostVnd.toLocaleString('en-US')} VND**`,
          '',
          '| SKU | Ingredient | Priority | Current Stock | Reorder Threshold | Order Qty | Unit Cost (VND) | Est. Total (VND) |',
          '| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: |',
        ];

  for (const line of po.lines) {
    headerLines.push(
      `| \`${line.sku}\` | ${line.name[lang]} | **${line.priority}** | ${line.currentStock.toLocaleString('en-US')} ${line.unit} | ${line.lowThreshold.toLocaleString('en-US')} ${line.unit} | **+${line.orderQuantity.toLocaleString('en-US')} ${line.unit}** | ${line.unitCostVnd.toLocaleString('en-US')} | **${line.estimatedCostVnd.toLocaleString('en-US')}** |`
    );
  }

  headerLines.push('');
  headerLines.push(
    lang === 'vi'
      ? `> Tự động khởi tạo bởi **PulsePOS & Cloud F&B v2.0** BOM Inventory Engine · Vui lòng xác nhận giao hàng trong 4 giờ.`
      : `> Auto-generated by **PulsePOS & Cloud F&B v2.0** BOM Inventory Engine · Please confirm supplier dispatch within 4 hours.`
  );

  return `\uFEFF${headerLines.join('\n')}\n`;
}

export function restockAllLowStockItems(inventory: InventoryItem[]): InventoryItem[] {
  return inventory.map((item) => {
    const status = getStockStatus(item);
    if (status === 'ok') return item;
    const add = status === 'critical' ? item.restockStep * 2 : item.restockStep;
    const nextStock = item.currentStock + add;
    return {
      ...item,
      currentStock: nextStock,
      openingStock: Math.max(item.openingStock, nextStock),
    };
  });
}
