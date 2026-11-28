import type { Language } from '../types/pos';

export interface Dictionary {
  appTagline: string;
  workspaces: {
    pos: string;
    kds: string;
    analytics: string;
    menuLab: string;
    queueLab: string;
    posShort: string;
    kdsShort: string;
    analyticsShort: string;
    menuLabShort: string;
    queueLabShort: string;
  };
  searchShortcut: string;
  searchPlaceholder: string;
  branchLabel: string;
  shiftActive: string;
  liveSync: {
    label: string;
    tabSingular: string;
    tabPlural: string;
    openKdsHint: string;
    kdsOrderTitle: string;
    kdsOrderDetail: string;
    cashierReadyTitle: string;
    cashierReadyDetail: string;
    floorplanSyncedTitle: string;
    floorplanSyncedDetail: string;
  };
  floorplanDesigner: {
    triggerBtn: string;
    title: string;
    subtitle: string;
    addSectionTitle: string;
    codeLabel: string;
    codePlaceholder: string;
    zoneLabel: string;
    seatsLabel: string;
    addBtn: string;
    existingTitle: string;
    dineInCountSuffix: string;
    availableBadge: string;
    occupiedBadge: string;
    protectedHint: string;
    moveUp: string;
    moveDown: string;
    deleteBtn: string;
    closeBtn: string;
    addedToast: string;
    removedToast: string;
    errors: {
      INVALID_CODE: string;
      DUPLICATE_CODE: string;
      INVALID_SEATS: string;
      INVALID_ZONE: string;
      TABLE_NOT_FOUND: string;
      TABLE_OCCUPIED: string;
      SYSTEM_CHANNEL: string;
      LAST_DINE_IN_TABLE: string;
    };
  };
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
    qrModeOffline: string;
    qrModeLive: string;
    qrLiveFallback: string;
    emvcoVerified: string;
    copyEmvco: string;
    bankLabel: string;
    bankBinLabel: string;
    accountNoLabel: string;
    accountNameLabel: string;
    transferNoteLabel: string;
    autoFillHint: string;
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
    vietQrLabel: string;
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
    qrSelfOrderBadge: string;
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
    printZReport: string;
    ledgerPersistedBadge: string;
    resetShiftBtn: string;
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
    poBannerTitle: string;
    poBannerSub: string;
    poExportCsv: string;
    poExportMd: string;
    poRestockAll: string;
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
  tableQr: {
    triggerBtn: string;
    title: string;
    subtitle: string;
    selectTableLabel: string;
    standTitle: string;
    standHint: string;
    simulateScanBtn: string;
    scannedStatus: string;
    phoneHeader: string;
    phoneSub: string;
    guestNoteLabel: string;
    guestNotePlaceholder: string;
    prepayToggleLabel: string;
    prepayToggleHint: string;
    emptyCartHint: string;
    placeOrderBtn: string;
    successTitle: string;
    successSub: string;
    jumpToKdsBtn: string;
    orderAgainBtn: string;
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
      analytics: 'Doanh Thu',
      menuLab: 'BCG Menu',
      queueLab: 'Tải Bếp M/M/c',
      posShort: 'POS & Bàn',
      kdsShort: 'Bếp KDS',
      analyticsShort: 'Doanh Thu',
      menuLabShort: 'BCG Menu',
      queueLabShort: 'Tải Bếp M/M/c',
    },
    searchShortcut: 'Tìm món / bàn',
    searchPlaceholder: 'Gõ tên món, mã SKU (CF-01), số bàn (T05) hoặc thao tác...',
    branchLabel: 'Chi nhánh',
    shiftActive: 'CA SÁNG ĐANG MỞ',
    liveSync: {
      label: 'Live Sync',
      tabSingular: 'Tab',
      tabPlural: 'Tabs',
      openKdsHint: 'BroadcastChannel <50ms · Chạm để mở Tab Bếp KDS ghép nối',
      kdsOrderTitle: 'Đồng bộ Live: Phiếu mới tại Bếp KDS',
      kdsOrderDetail: 'Đã nhận tức thì từ máy POS qua BroadcastChannel',
      cashierReadyTitle: 'Bếp KDS báo Sẵn Sàng Ra Món',
      cashierReadyDetail: 'Đơn đã hoàn tất tại Bếp · Sẵn sàng phục vụ khách',
      floorplanSyncedTitle: 'Sơ đồ bàn vừa đồng bộ Live',
      floorplanSyncedDetail: 'Cấu hình bàn & khu vực đã cập nhật từ Tab quản lý',
    },
    floorplanDesigner: {
      triggerBtn: 'Sửa Sơ Đồ',
      title: 'Thiết Kế Sơ Đồ Bàn (Floorplan Designer)',
      subtitle: 'Thêm bàn mới, đổi khu vực (Window / Patio / Bar / VIP), chỉnh số ghế 2–10 & bảo vệ bàn đang có khách',
      addSectionTitle: 'Thêm Bàn Phục Vụ Mới',
      codeLabel: 'Mã bàn',
      codePlaceholder: 'VD: T09',
      zoneLabel: 'Khu vực',
      seatsLabel: 'Số ghế (2–10)',
      addBtn: 'Thêm Bàn Vào Sơ Đồ',
      existingTitle: 'Danh Sách Bàn Tại Quán',
      dineInCountSuffix: 'bàn tại chỗ',
      availableBadge: 'Đang Trống',
      occupiedBadge: 'Có Khách · Được Bảo Vệ',
      protectedHint: 'Bàn đang phục vụ hoặc chờ thanh toán được khóa xóa để tránh mất phiếu order.',
      moveUp: 'Đẩy lên',
      moveDown: 'Đẩy xuống',
      deleteBtn: 'Xóa bàn',
      closeBtn: 'Hoàn tất thiết kế',
      addedToast: 'Đã thêm bàn mới vào sơ đồ & lưu tự động',
      removedToast: 'Đã gỡ bàn trống khỏi sơ đồ chi nhánh',
      errors: {
        INVALID_CODE: 'Mã bàn cần tối thiểu 2 ký tự chữ hoặc số (VD: T09).',
        DUPLICATE_CODE: 'Mã bàn này đã tồn tại trên sơ đồ chi nhánh.',
        INVALID_SEATS: 'Sức chứa hợp lệ từ 2 đến 10 ghế cho mỗi bàn.',
        INVALID_ZONE: 'Vui lòng chọn khu vực hợp lệ (Window / Patio / Bar / VIP).',
        TABLE_NOT_FOUND: 'Không tìm thấy bàn cần thao tác.',
        TABLE_OCCUPIED: 'Không thể xóa bàn đang có khách hoặc có phiếu order chưa thanh toán.',
        SYSTEM_CHANNEL: 'Kênh Mang Đi / Giao Hàng là kênh hệ thống cố định.',
        LAST_DINE_IN_TABLE: 'Phải giữ lại ít nhất 1 bàn phục vụ tại chỗ trên sơ đồ.',
      },
    },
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
      qrTitle: 'VietQR Techcombank Chuẩn EMVCo NAPAS 247',
      qrScanHint: 'Quét trực tiếp bằng app Ngân hàng để tự động điền số tiền và nội dung đối soát.',
      qrModeOffline: 'Offline EMVCo',
      qrModeLive: 'Live VietQR',
      qrLiveFallback: 'Đang dùng mã EMVCo Offline (quét chuẩn 100% không cần mạng)',
      emvcoVerified: 'EMVCo CRC-16 Hợp Lệ',
      copyEmvco: 'Sao chép chuỗi EMVCo',
      bankLabel: 'Ngân hàng',
      bankBinLabel: 'Mã BIN',
      accountNoLabel: 'Số tài khoản',
      accountNameLabel: 'Chủ tài khoản',
      transferNoteLabel: 'Nội dung CK tự điền',
      autoFillHint: 'Tự động mã hóa vào Tag 62-08 & URL VietQR',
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
      vietQrLabel: 'EMVCo VietQR · Techcombank 970407',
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
      qrSelfOrderBadge: 'QR TẠI BÀN',
      paidBadge: 'Đã TT',
      unpaidBadge: 'Chưa TT',
      emptyCol: 'Không có phiếu ở trạng thái này',
      itemsDone: 'món xong',
    },
    analytics: {
      title: 'Phân Tích Doanh Thu Ca & Kiểm Soát Kho',
      subtitle: 'Số liệu cộng dồn tức thì sau mỗi hóa đơn, tự lưu IndexedDB & đề xuất nhập kho tự động',
      exportCsv: 'Xuất Z-Report (.CSV)',
      exportJson: 'Xuất Dữ Liệu (.JSON)',
      printZReport: 'In Z-Report (A4)',
      ledgerPersistedBadge: 'Đã lưu sổ cái (IDB + Local)',
      resetShiftBtn: 'Đặt lại ca mẫu',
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
      poBannerTitle: 'Đề Xuất Phiếu Nhập Kho Tự Động (Auto-PO)',
      poBannerSub: 'Phát hiện nguyên liệu dưới ngưỡng an toàn · Xuất đơn đặt hàng 1 chạm',
      poExportCsv: 'Xuất PO (.CSV)',
      poExportMd: 'Xuất PO (.MD)',
      poRestockAll: 'Nhập đủ tất cả',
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
    tableQr: {
      triggerBtn: 'QR Tại Bàn',
      title: 'Mô Phỏng Gọi Món QR Tại Bàn (Table QR Self-Order)',
      subtitle: 'Quét mã QR bàn -> Khách tự chọn món trên di động -> Đẩy thẳng tới Màn Hình Bếp KDS',
      selectTableLabel: 'Chọn bàn mô phỏng',
      standTitle: 'Standee QR Đặt Tại Bàn',
      standHint: 'Mã QR chứa đường dẫn bàn & chi nhánh để khách mở thực đơn trực tiếp',
      simulateScanBtn: 'Mô Phỏng Khách Quét QR',
      scannedStatus: 'Đã kết nối thực đơn di động',
      phoneHeader: 'Thực Đơn Tự Phục Vụ',
      phoneSub: 'Gửi thẳng tới Bar & Bếp · Không cần chờ nhân viên',
      guestNoteLabel: 'Ghi chú của khách',
      guestNotePlaceholder: 'VD: Ít đá, phục vụ bánh nóng cùng lúc...',
      prepayToggleLabel: 'Thanh toán ngay qua VietQR Techcombank',
      prepayToggleHint: 'Tự ghi nhận hóa đơn đã thanh toán & doanh thu ca',
      emptyCartHint: 'Chọn ít nhất 1 món để gửi xuống Bếp KDS',
      placeOrderBtn: 'Đặt Món & Đẩy Thẳng KDS',
      successTitle: 'Đơn Hàng Đã Chuyển Thẳng Tới Bếp!',
      successSub: 'Bếp KDS và Tồn kho BOM đã nhận phiếu tức thì.',
      jumpToKdsBtn: 'Xem Phiếu Ngay Trên Bếp KDS',
      orderAgainBtn: 'Đặt thêm đơn bàn khác',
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
      stack: 'PulsePOS v5.0 · 3D Roastery Twin · Menu BCG Lab · Erlang-C Queue Sim · Multi-Tab KDS · .NET 10',
      status: 'Đồng bộ Multi-Tab Live & Sổ cái Local hoạt động',
    },
  },
  en: {
    appTagline: 'Multi-Branch F&B Cloud Terminal',
    workspaces: {
      pos: 'POS',
      kds: 'KDS',
      analytics: 'Analytics',
      menuLab: 'Menu BCG',
      queueLab: 'Queue Sim',
      posShort: 'POS',
      kdsShort: 'KDS',
      analyticsShort: 'Analytics',
      menuLabShort: 'Menu BCG',
      queueLabShort: 'Queue Sim',
    },
    searchShortcut: 'Search SKU / table',
    searchPlaceholder: 'Type menu item, SKU (CF-01), table (T05), or workspace...',
    branchLabel: 'Branch',
    shiftActive: 'MORNING SHIFT LIVE',
    liveSync: {
      label: 'Live Sync',
      tabSingular: 'Tab',
      tabPlural: 'Tabs',
      openKdsHint: 'BroadcastChannel <50ms · Click to open paired Kitchen KDS tab',
      kdsOrderTitle: 'Live Sync: New Kitchen KDS Ticket',
      kdsOrderDetail: 'Synced instantaneously from POS terminal via BroadcastChannel',
      cashierReadyTitle: 'Kitchen KDS Bumped Ready',
      cashierReadyDetail: 'Order is plated and ready at the pass for runner pickup',
      floorplanSyncedTitle: 'Floorplan Synced Live',
      floorplanSyncedDetail: 'Table layout & seating updated from paired manager tab',
    },
    floorplanDesigner: {
      triggerBtn: 'Edit Floorplan',
      title: 'Interactive Floorplan Table Designer',
      subtitle: 'Add new tables, assign zones (Window / Patio / Bar / VIP), configure 2–10 seats & guard occupied tables',
      addSectionTitle: 'Add New Dine-In Table',
      codeLabel: 'Table Code',
      codePlaceholder: 'e.g. T09',
      zoneLabel: 'Zone',
      seatsLabel: 'Seating Capacity (2–10)',
      addBtn: 'Add Table to Floorplan',
      existingTitle: 'Configured Dine-In Tables',
      dineInCountSuffix: 'dine-in tables',
      availableBadge: 'Idle',
      occupiedBadge: 'Occupied · Protected',
      protectedHint: 'Occupied tables with active items or KDS tickets cannot be deleted until settled.',
      moveUp: 'Move up',
      moveDown: 'Move down',
      deleteBtn: 'Remove table',
      closeBtn: 'Done Designing',
      addedToast: 'New table added to floorplan & persisted',
      removedToast: 'Idle table removed from branch floorplan',
      errors: {
        INVALID_CODE: 'Table code must be at least 2 alphanumeric characters (e.g. T09).',
        DUPLICATE_CODE: 'A table with this code already exists on this branch.',
        INVALID_SEATS: 'Seating capacity must be an integer between 2 and 10.',
        INVALID_ZONE: 'Please pick a valid zone (Window / Patio / Bar / VIP).',
        TABLE_NOT_FOUND: 'Table not found.',
        TABLE_OCCUPIED: 'Cannot delete an occupied table with active check or KDS ticket.',
        SYSTEM_CHANNEL: 'Takeaway and Delivery are protected system fulfillment channels.',
        LAST_DINE_IN_TABLE: 'At least one dine-in table must remain on the floorplan.',
      },
    },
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
      qrTitle: 'Techcombank VietQR · EMVCo NAPAS 247',
      qrScanHint: 'Scan with any Vietnamese Banking app to auto-fill exact VND total & order memo.',
      qrModeOffline: 'Offline EMVCo',
      qrModeLive: 'Live VietQR',
      qrLiveFallback: 'Rendering Offline EMVCo SVG (100% scannable without network)',
      emvcoVerified: 'EMVCo CRC-16 Verified',
      copyEmvco: 'Copy EMVCo Payload',
      bankLabel: 'Bank',
      bankBinLabel: 'Bank BIN',
      accountNoLabel: 'Account No.',
      accountNameLabel: 'Beneficiary',
      transferNoteLabel: 'Auto-Fill Order Memo',
      autoFillHint: 'Encoded live into EMVCo Tag 62-08 & VietQR URL',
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
      vietQrLabel: 'EMVCo VietQR · Techcombank 970407',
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
      qrSelfOrderBadge: 'TABLE QR',
      paidBadge: 'Paid',
      unpaidBadge: 'Open',
      emptyCol: 'No tickets in this stage',
      itemsDone: 'items done',
    },
    analytics: {
      title: 'Live Shift Analytics & Inventory Control',
      subtitle: 'Persistent IndexedDB shift revenue ledger, BOM stock deduction & 1-click Auto-PO',
      exportCsv: 'Export Z-Report (.CSV)',
      exportJson: 'Export JSON',
      printZReport: 'Print Z-Report (A4)',
      ledgerPersistedBadge: 'Ledger Persisted (IDB + Local)',
      resetShiftBtn: 'Reset Demo Shift',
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
      poBannerTitle: 'Automated Restock Purchase Order (Auto-PO)',
      poBannerSub: 'Ingredients below reorder threshold detected · Export supplier PO in 1 click',
      poExportCsv: 'Export PO (.CSV)',
      poExportMd: 'Export PO (.MD)',
      poRestockAll: 'Restock All Low',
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
    tableQr: {
      triggerBtn: 'Table QR',
      title: 'Interactive Table QR Self-Order Simulator',
      subtitle: 'Scan Table QR -> Guest Mobile Order -> Pushes Straight To Kitchen Display (KDS)',
      selectTableLabel: 'Select dine-in table',
      standTitle: 'Tabletop Acrylic QR Stand',
      standHint: 'Real scannable QR linking directly to table & branch guest menu',
      simulateScanBtn: 'Simulate Guest QR Scan',
      scannedStatus: 'Guest mobile menu connected',
      phoneHeader: 'Table Self-Order Menu',
      phoneSub: 'Direct to Barista & Kitchen KDS · Zero counter wait',
      guestNoteLabel: 'Guest note for kitchen',
      guestNotePlaceholder: 'e.g., Less ice, serve pastry warm...',
      prepayToggleLabel: 'Instant Techcombank VietQR Pre-Pay',
      prepayToggleHint: 'Auto-settles shift revenue & marks KDS ticket Paid',
      emptyCartHint: 'Add at least 1 item to push straight to Kitchen KDS',
      placeOrderBtn: 'Place Guest Order -> Push KDS',
      successTitle: 'Order Pushed Straight to Kitchen KDS!',
      successSub: 'Live KDS queue & BOM inventory updated instantaneously.',
      jumpToKdsBtn: 'Inspect Ticket in Live KDS',
      orderAgainBtn: 'Simulate Another Table Order',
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
      stack: 'PulsePOS v5.0 · 3D Roastery Twin · Menu BCG Lab · Erlang-C Queue Sim · Multi-Tab KDS · .NET 10',
      status: 'Multi-Tab Live Sync & Local Ledger Active',
    },
  },
};
