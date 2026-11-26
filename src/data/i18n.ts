import type { Language } from '../types/pos';

export interface Dictionary {
  appTagline: string;
  workspaces: {
    pos: string;
    kds: string;
    analytics: string;
    posShort: string;
    kdsShort: string;
    analyticsShort: string;
  };
  searchShortcut: string;
  searchPlaceholder: string;
  branchLabel: string;
  shiftActive: string;
  categories: {
    all: string;
    coffee: string;
    'matcha-coldbrew': string;
    bakery: string;
    brunch: string;
  };
  tableStatus: {
    available: string;
    serving: string;
    'awaiting-payment': string;
  };
  pos: {
    floorplanTitle: string;
    floorplanSubtitle: string;
    seatsUnit: string;
    menuTitle: string;
    quickAdd: string;
    customize: string;
    ticketTitle: string;
    emptyTicketTitle: string;
    emptyTicketHint: string;
    clearTicket: string;
    promoPlaceholder: string;
    applyPromo: string;
    promoInvalid: string;
    promoMinSpend: string;
    subtotal: string;
    discount: string;
    vatLabel: string;
    grandTotal: string;
    splitBill: string;
    sendKdsOnly: string;
    sendAndPay: string;
    kdsSentToast: string;
    kdsSyncedBadge: string;
    editModifiers: string;
  };
  modifierModal: {
    title: string;
    sizeGroup: string;
    iceSugarGroup: string;
    addonGroup: string;
    prepGroup: string;
    noteLabel: string;
    notePlaceholder: string;
    quantity: string;
    addToOrder: string;
  };
  splitModal: {
    title: string;
    subtitle: string;
    equalTab: string;
    byItemTab: string;
    guestsLabel: string;
    perGuest: string;
    remainderNote: string;
    markPaid: string;
    paid: string;
    groupLabel: string;
    assignHint: string;
    close: string;
  };
  paymentModal: {
    title: string;
    orderRef: string;
    totalDue: string;
    methods: {
      cash: string;
      vietqr: string;
      card: string;
    };
    cashTendered: string;
    exactAmount: string;
    changeDue: string;
    insufficientCash: string;
    qrTitle: string;
    qrScanHint: string;
    bankLabel: string;
    accountNoLabel: string;
    accountNameLabel: string;
    transferNoteLabel: string;
    copied: string;
    copy: string;
    cardTitle: string;
    cardSubtitle: string;
    cardTerminalReady: string;
    confirmCash: string;
    confirmQr: string;
    confirmCard: string;
    kdsPushedNote: string;
  };
  receiptModal: {
    title: string;
    printedCopy: string;
    invoiceNo: string;
    time: string;
    cashier: string;
    table: string;
    payment: string;
    tendered: string;
    change: string;
    thankYou: string;
    wifiLine: string;
    printBtn: string;
    downloadTxtBtn: string;
    doneBtn: string;
  };
  kds: {
    title: string;
    subtitle: string;
    allStations: string;
    baristaStation: string;
    kitchenStation: string;
    simulateOrder: string;
    columns: {
      queued: string;
      preparing: string;
      ready: string;
    };
    metrics: {
      queued: string;
      preparing: string;
      ready: string;
      avgPrep: string;
      ordersPerHour: string;
    };
    slaLegend: string;
    startPrep: string;
    bumpReady: string;
    markServed: string;
    rushBadge: string;
    paidBadge: string;
    unpaidBadge: string;
    emptyCol: string;
    itemsDone: string;
  };
  analytics: {
    title: string;
    subtitle: string;
    exportCsv: string;
    exportJson: string;
    kpis: {
      revenue: string;
      orders: string;
      avgTicket: string;
      slaRate: string;
    };
    hourlyChartTitle: string;
    hourlyChartSub: string;
    peakHour: string;
    topSkuTitle: string;
    topSkuSub: string;
    unitsSold: string;
    paymentMixTitle: string;
    inventoryTitle: string;
    inventorySub: string;
    stockStatus: {
      ok: string;
      low: string;
      critical: string;
    };
    usedShift: string;
    restockBtn: string;
    recentOrdersTitle: string;
    recentOrdersSub: string;
    viewReceipt: string;
    colOrder: string;
    colTable: string;
    colMethod: string;
    colTotal: string;
    colSla: string;
  };
  commandPalette: {
    title: string;
    empty: string;
    menuGroup: string;
    tableGroup: string;
    workspaceGroup: string;
    addHint: string;
    jumpHint: string;
  };
  footer: {
    attribution: string;
    stack: string;
    status: string;
  };
}

export const I18N: Record<Language, Dictionary> = {
  vi: {
    appTagline: 'Multi-Branch F&B Cloud Terminal',
    workspaces: {
      pos: 'POS & Bàn',
      kds: 'Bếp KDS',
      analytics: 'Doanh Thu & Kho',
      posShort: 'POS & Bàn',
      kdsShort: 'Bếp KDS',
      analyticsShort: 'Doanh Thu',
    },
    searchShortcut: 'Tìm món / bàn',
    searchPlaceholder: 'Gõ tên món, mã SKU (CF-01), số bàn (T05) hoặc thao tác...',
    branchLabel: 'Chi nhánh',
    shiftActive: 'CA SÁNG ĐANG MỞ',
    categories: {
      all: 'Tất Cả (12)',
      coffee: 'Cà Phê Đặc Sản',
      'matcha-coldbrew': 'Matcha & Ủ Lạnh',
      bakery: 'Bánh Bơ Pháp',
      brunch: 'Brunch Thủ Công',
    },
    tableStatus: {
      available: 'Trống',
      serving: 'Đang Phục Vụ',
      'awaiting-payment': 'Chờ Thanh Toán',
    },
    pos: {
      floorplanTitle: 'Sơ Đồ Bàn & Kênh Bán',
      floorplanSubtitle: 'Chọn bàn hoặc kênh bán để mở phiếu order trực tiếp',
      seatsUnit: 'ghế',
      menuTitle: 'Thực Đơn Bar & Bếp',
      quickAdd: 'Thêm nhanh',
      customize: 'Tùy chọn',
      ticketTitle: 'Phiếu Order',
      emptyTicketTitle: 'Chưa có món nào trên phiếu',
      emptyTicketHint: 'Chạm vào món bên trái để tùy chỉnh Size / Đá / Topping hoặc bấm nút + thêm nhanh.',
      clearTicket: 'Xóa phiếu',
      promoPlaceholder: 'Nhập mã (PULSE10, MORNING20K)',
      applyPromo: 'Áp dụng',
      promoInvalid: 'Mã khuyến mãi không hợp lệ',
      promoMinSpend: 'Chưa đủ giá trị đơn tối thiểu',
      subtotal: 'Tạm tính',
      discount: 'Khuyến mãi',
      vatLabel: 'Thuế VAT (8%)',
      grandTotal: 'Tổng thanh toán',
      splitBill: 'Chia Bill',
      sendKdsOnly: 'Gửi Bếp KDS',
      sendAndPay: 'Gửi Bếp KDS & Thanh Toán',
      kdsSentToast: 'Đã đẩy phiếu tới Màn Hình Bếp KDS & tự động trừ định mức kho',
      kdsSyncedBadge: 'Đã gửi bếp',
      editModifiers: 'Sửa tùy chọn',
    },
    modifierModal: {
      title: 'Tùy Chỉnh Món & Định Lượng',
      sizeGroup: 'Kích Cỡ Ly',
      iceSugarGroup: 'Mức Đá & Độ Ngọt',
      addonGroup: 'Topping & Sữa Hạt',
      prepGroup: 'Yêu Cầu Bếp & Ăn Kèm',
      noteLabel: 'Ghi chú cho Barista / Bếp',
      notePlaceholder: 'VD: Ít bọt, phục vụ sau món ăn chính...',
      quantity: 'Số lượng',
      addToOrder: 'Thêm Vào Phiếu',
    },
    splitModal: {
      title: 'Tính Tiền Chia Bill Thông Minh',
      subtitle: 'Hỗ trợ chia đều theo đầu người hoặc tách riêng từng món cho nhóm khách',
      equalTab: 'Chia Đều (2–6 Người)',
      byItemTab: 'Tách Theo Món',
      guestsLabel: 'Số khách chia bill',
      perGuest: 'Mỗi khách thanh toán',
      remainderNote: 'Khách #1 cộng phần làm tròn chênh lệch để khớp 100% tổng hóa đơn.',
      markPaid: 'Thu xong',
      paid: 'Đã thu',
      groupLabel: 'Nhóm',
      assignHint: 'Chạm nút nhóm (A / B / C) ở từng dòng món để tách bill tự động.',
      close: 'Đóng bộ chia bill',
    },
    paymentModal: {
      title: 'Thanh Toán & Xuất Hóa Đơn',
      orderRef: 'Mã đơn hàng',
      totalDue: 'Cần thanh toán',
      methods: {
        cash: 'Tiền Mặt',
        vietqr: 'VietQR 24/7',
        card: 'Thẻ POS / Tap',
      },
      cashTendered: 'Khách đưa',
      exactAmount: 'Đủ tiền',
      changeDue: 'Tiền thối lại khách',
      insufficientCash: 'Số tiền khách đưa chưa đủ tổng đơn',
      qrTitle: 'Quét Mã VietQR Chuyển Khoản Nhanh',
      qrScanHint: 'Mở app Ngân hàng hoặc MoMo / ZaloPay để quét mã tự điền số tiền và nội dung.',
      bankLabel: 'Ngân hàng',
      accountNoLabel: 'Số tài khoản',
      accountNameLabel: 'Chủ tài khoản',
      transferNoteLabel: 'Nội dung CK',
      copied: 'Đã sao chép',
      copy: 'Sao chép',
      cardTitle: 'Thanh Toán Thẻ / Apple Pay / Tap-to-Pay',
      cardSubtitle: 'Thiết bị đầu cuối mPOS đã kết nối sẵn sàng nhận chạm NFC / EMV Chip.',
      cardTerminalReady: 'Terminal Online · TLS 1.3 Encrypted',
      confirmCash: 'Xác Nhận Thu Tiền Mặt & In Bill',
      confirmQr: 'Xác Nhận Đã Nhận VietQR & In Bill',
      confirmCard: 'Xác Nhận Quẹt Thẻ Thành Công',
      kdsPushedNote: 'Phiếu bếp đã tự động đồng bộ sang KDS và trừ tồn kho nguyên liệu.',
    },
    receiptModal: {
      title: 'Xem Trước Hóa Đơn Nhiệt 80mm',
      printedCopy: 'BẢN IN KHÁCH HÀNG · 80MM THERMAL',
      invoiceNo: 'Số HĐ',
      time: 'Giờ in',
      cashier: 'Thu ngân',
      table: 'Bàn / Kênh',
      payment: 'Phương thức',
      tendered: 'Khách đưa',
      change: 'Tiền thối',
      thankYou: 'Cảm ơn quý khách · Hẹn gặp lại!',
      wifiLine: 'Wi-Fi: PulseRoasters_5G · Pass: specialtycoffee',
      printBtn: 'In Hóa Đơn (80mm)',
      downloadTxtBtn: 'Tải Biên Lai (.txt)',
      doneBtn: 'Hoàn Tất & Giải Phóng Bàn',
    },
    kds: {
      title: 'Màn Hình Điều Phối Bếp & Quầy Bar (KDS)',
      subtitle: 'Đồng bộ thời gian thực từ mọi máy thu ngân POS · Cảnh báo SLA tự động',
      allStations: 'Tất Cả Trạm',
      baristaStation: 'Quầy Barista',
      kitchenStation: 'Bếp Bánh & Brunch',
      simulateOrder: '+ Mô Phỏng Đơn GrabFood',
      columns: {
        queued: 'Mới Nhận',
        preparing: 'Đang Pha Chế',
        ready: 'Sẵn Sàng Phục Vụ',
      },
      metrics: {
        queued: 'Chờ làm',
        preparing: 'Đang làm',
        ready: 'Chờ ra món',
        avgPrep: 'TG pha chế TB',
        ordersPerHour: 'Tốc độ đơn / giờ',
      },
      slaLegend: 'SLA: <3p Chuẩn · 3–6p Lưu ý · >6p Quá hạn',
      startPrep: 'Bắt Đầu Làm',
      bumpReady: 'Hoàn Tất / Bump',
      markServed: 'Đã Ra Món',
      rushBadge: 'ƯU TIÊN',
      paidBadge: 'Đã TT',
      unpaidBadge: 'Chưa TT',
      emptyCol: 'Không có phiếu ở trạng thái này',
      itemsDone: 'món xong',
    },
    analytics: {
      title: 'Phân Tích Doanh Thu Ca & Kiểm Soát Kho',
      subtitle: 'Số liệu cộng dồn tức thì sau mỗi hóa đơn thanh toán và tự động khấu trừ định lượng BOM',
      exportCsv: 'Xuất Z-Report (.CSV)',
      exportJson: 'Xuất Dữ Liệu (.JSON)',
      kpis: {
        revenue: 'Doanh Thu Ca Hiện Tại',
        orders: 'Tổng Số Đơn',
        avgTicket: 'Giá Trị TB / Đơn',
        slaRate: 'Tỷ Lệ Đạt SLA (<6p)',
      },
      hourlyChartTitle: 'Biểu Đồ Doanh Thu Theo Khung Giờ',
      hourlyChartSub: 'Đơn vị VNĐ / USD quy đổi trực tiếp từ sổ cái ca hiện hành',
      peakHour: 'Giờ cao điểm',
      topSkuTitle: 'Cơ Cấu Món Bán Chạy Nhất',
      topSkuSub: 'Xếp hạng theo doanh thu thuần & số lượng bán trong ca',
      unitsSold: 'ly/phần',
      paymentMixTitle: 'Tỷ Trọng Phương Thức Thanh Toán',
      inventoryTitle: 'Tồn Kho Nguyên Liệu Thực Tế (BOM Auto-Deduct)',
      inventorySub: 'Tự động khấu trừ hạt cà phê, sữa yến mạch, croissant ngay khi đẩy đơn từ POS',
      stockStatus: {
        ok: 'Ổn Định',
        low: 'Sắp Hết',
        critical: 'Cảnh Báo Đỏ',
      },
      usedShift: 'Đã dùng ca này',
      restockBtn: 'Nhập kho',
      recentOrdersTitle: 'Sổ Cái Hóa Đơn Vừa Thanh Toán',
      recentOrdersSub: 'Nhấn vào từng giao dịch để mở lại bản in hóa đơn nhiệt 80mm',
      viewReceipt: 'Xem Bill',
      colOrder: 'Mã HĐ',
      colTable: 'Bàn / Kênh',
      colMethod: 'Thanh Toán',
      colTotal: 'Tổng Tiền',
      colSla: 'SLA Bếp',
    },
    commandPalette: {
      title: 'Điều Khiển Nhanh PulsePOS',
      empty: 'Không tìm thấy món ăn, bàn hoặc lệnh phù hợp.',
      menuGroup: 'Thêm nhanh món vào phiếu hiện tại',
      tableGroup: 'Chuyển nhanh tới bàn / kênh',
      workspaceGroup: 'Chuyển không gian làm việc',
      addHint: 'Thêm +1',
      jumpHint: 'Mở ngay',
    },
    footer: {
      attribution: 'Built by TVT Studio · Custom POS & Retail Architecture',
      stack: 'PulsePOS Engine v2.6 · Optimistic Sync · Offline-Ready BOM',
      status: 'Đồng bộ Cloud thời gian thực',
    },
  },
  en: {
    appTagline: 'Multi-Branch F&B Cloud Terminal',
    workspaces: {
      pos: 'POS & Tables',
      kds: 'Kitchen KDS',
      analytics: 'Analytics & Stock',
      posShort: 'POS',
      kdsShort: 'KDS',
      analyticsShort: 'Analytics',
    },
    searchShortcut: 'Search SKU / table',
    searchPlaceholder: 'Type menu item, SKU (CF-01), table (T05), or workspace...',
    branchLabel: 'Branch',
    shiftActive: 'MORNING SHIFT LIVE',
    categories: {
      all: 'All Items (12)',
      coffee: 'Specialty Coffee',
      'matcha-coldbrew': 'Matcha & Cold Brew',
      bakery: 'Viennoiserie',
      brunch: 'All-Day Brunch',
    },
    tableStatus: {
      available: 'Available',
      serving: 'Serving',
      'awaiting-payment': 'Check Pending',
    },
    pos: {
      floorplanTitle: 'Floorplan & Channels',
      floorplanSubtitle: 'Select a table or fulfillment channel to manage active order',
      seatsUnit: 'seats',
      menuTitle: 'Bar & Bistro Menu',
      quickAdd: 'Quick Add',
      customize: 'Customize',
      ticketTitle: 'Order Ticket',
      emptyTicketTitle: 'No items on this ticket yet',
      emptyTicketHint: 'Tap any menu card to configure Size / Ice / Add-ons or press + for instant add.',
      clearTicket: 'Clear',
      promoPlaceholder: 'Promo code (PULSE10, MORNING20K)',
      applyPromo: 'Apply',
      promoInvalid: 'Invalid promo code',
      promoMinSpend: 'Minimum order amount not met',
      subtotal: 'Subtotal',
      discount: 'Discount',
      vatLabel: 'VAT Tax (8%)',
      grandTotal: 'Total Due',
      splitBill: 'Split Bill',
      sendKdsOnly: 'Fire to KDS',
      sendAndPay: 'Fire to KDS & Pay',
      kdsSentToast: 'Ticket fired to Kitchen Display (KDS) & BOM inventory deducted',
      kdsSyncedBadge: 'Sent to KDS',
      editModifiers: 'Edit options',
    },
    modifierModal: {
      title: 'Customize Item & Modifiers',
      sizeGroup: 'Cup Size',
      iceSugarGroup: 'Ice & Sweetness',
      addonGroup: 'Milk & Barista Add-ons',
      prepGroup: 'Kitchen Prep & Extras',
      noteLabel: 'Barista / Kitchen Note',
      notePlaceholder: 'e.g., Extra hot, serve after brunch plate...',
      quantity: 'Quantity',
      addToOrder: 'Add to Ticket',
    },
    splitModal: {
      title: 'Smart Split-Bill Calculator',
      subtitle: 'Split evenly across 2–6 guests or assign items into separate checks',
      equalTab: 'Equal Split (2–6)',
      byItemTab: 'Split By Item',
      guestsLabel: 'Number of guests',
      perGuest: 'Per guest share',
      remainderNote: 'Guest #1 absorbs rounding delta so the check reconciles 100%.',
      markPaid: 'Mark Paid',
      paid: 'Paid',
      groupLabel: 'Check',
      assignHint: 'Tap Check A / B / C on each line item to split dynamically.',
      close: 'Close Split Calculator',
    },
    paymentModal: {
      title: 'Checkout & Payment Settlement',
      orderRef: 'Order Reference',
      totalDue: 'Amount Due',
      methods: {
        cash: 'Cash',
        vietqr: 'VietQR Instant',
        card: 'POS Card / Tap',
      },
      cashTendered: 'Cash Tendered',
      exactAmount: 'Exact',
      changeDue: 'Change Due',
      insufficientCash: 'Cash tendered is less than total due',
      qrTitle: 'Scan Dynamic VietQR Code',
      qrScanHint: 'Scan with any Vietnamese Banking app to auto-fill exact amount & order ref.',
      bankLabel: 'Bank',
      accountNoLabel: 'Account No.',
      accountNameLabel: 'Beneficiary',
      transferNoteLabel: 'Transfer Ref',
      copied: 'Copied',
      copy: 'Copy',
      cardTitle: 'Contactless Card / Apple Pay / EMV',
      cardSubtitle: 'Countertop mPOS reader connected and armed for tap or chip insert.',
      cardTerminalReady: 'Terminal Online · TLS 1.3 Encrypted',
      confirmCash: 'Confirm Cash & Print Receipt',
      confirmQr: 'Confirm VietQR Paid & Print',
      confirmCard: 'Authorize Card & Print',
      kdsPushedNote: 'Order has been synced live to KDS and BOM stock auto-deducted.',
    },
    receiptModal: {
      title: '80mm Thermal Receipt Preview',
      printedCopy: 'CUSTOMER RECEIPT · 80MM THERMAL',
      invoiceNo: 'Receipt',
      time: 'Timestamp',
      cashier: 'Cashier',
      table: 'Table / Channel',
      payment: 'Tender',
      tendered: 'Received',
      change: 'Change',
      thankYou: 'Thank you for visiting · See you soon!',
      wifiLine: 'Wi-Fi: PulseRoasters_5G · Pass: specialtycoffee',
      printBtn: 'Print Receipt (80mm)',
      downloadTxtBtn: 'Download (.txt)',
      doneBtn: 'Done & Release Table',
    },
    kds: {
      title: 'Real-Time Kitchen & Barista Display (KDS)',
      subtitle: 'Live synchronized queue across all POS terminals with automated SLA timers',
      allStations: 'All Stations',
      baristaStation: 'Barista Bar',
      kitchenStation: 'Bakery & Kitchen',
      simulateOrder: '+ Simulate GrabFood Order',
      columns: {
        queued: 'New Queue',
        preparing: 'In Progress',
        ready: 'Ready for Pickup',
      },
      metrics: {
        queued: 'Queued',
        preparing: 'Cooking',
        ready: 'Ready',
        avgPrep: 'Avg Prep Time',
        ordersPerHour: 'Throughput / hr',
      },
      slaLegend: 'SLA: <3m Optimal · 3–6m Watch · >6m Overdue',
      startPrep: 'Start Prep',
      bumpReady: 'Bump Ready',
      markServed: 'Served',
      rushBadge: 'RUSH',
      paidBadge: 'Paid',
      unpaidBadge: 'Open',
      emptyCol: 'No tickets in this stage',
      itemsDone: 'items done',
    },
    analytics: {
      title: 'Live Shift Analytics & Inventory Control',
      subtitle: 'Real-time shift revenue ledger and automated recipe BOM stock deduction',
      exportCsv: 'Export Z-Report (.CSV)',
      exportJson: 'Export JSON',
      kpis: {
        revenue: 'Live Shift Revenue',
        orders: 'Completed Orders',
        avgTicket: 'Avg Ticket Value',
        slaRate: 'SLA Attainment (<6m)',
      },
      hourlyChartTitle: 'Hourly Revenue Velocity',
      hourlyChartSub: 'Real-time shift revenue curve updated on every POS settlement',
      peakHour: 'Peak hour',
      topSkuTitle: 'Top-Selling SKU Mix',
      topSkuSub: 'Ranked by net shift revenue and volume',
      unitsSold: 'sold',
      paymentMixTitle: 'Payment Tender Mix',
      inventoryTitle: 'Live Ingredient Inventory (BOM Auto-Deduct)',
      inventorySub: 'Automatically decrements beans, oat milk & pastries when POS orders fire',
      stockStatus: {
        ok: 'Healthy',
        low: 'Low Stock',
        critical: 'Critical',
      },
      usedShift: 'Shift usage',
      restockBtn: 'Restock',
      recentOrdersTitle: 'Recent Settled Receipts',
      recentOrdersSub: 'Click any settled transaction to inspect or reprint its 80mm thermal receipt',
      viewReceipt: 'Receipt',
      colOrder: 'Order Ref',
      colTable: 'Table / Channel',
      colMethod: 'Method',
      colTotal: 'Grand Total',
      colSla: 'Kitchen SLA',
    },
    commandPalette: {
      title: 'PulsePOS Quick Command',
      empty: 'No matching menu item, table, or action.',
      menuGroup: 'Quick-add SKU to active ticket',
      tableGroup: 'Switch to table / channel',
      workspaceGroup: 'Switch workspace',
      addHint: 'Add +1',
      jumpHint: 'Switch',
    },
    footer: {
      attribution: 'Built by TVT Studio · Custom POS & Retail Architecture',
      stack: 'PulsePOS Engine v2.6 · Optimistic Sync · Offline-Ready BOM',
      status: 'Real-time Cloud Sync Active',
    },
  },
};
