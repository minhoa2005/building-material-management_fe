/**
 * QUY TẮC MÀU SẮC (UI/UX RULE):
 * Mỗi màn hình không được vượt quá 3 màu sắc chủ đạo (Quy tắc 60-30-10):
 * 1. 60% Nền & Trung tính: bg.app (#f8f9fc), bg.card (#ffffff), border.divider (#e6e8f0).
 * 2. 30% Thương hiệu: brand.primary (#11025e) cho nút chính, menu active, tiêu đề trọng tâm.
 * 3. 10% Điểm nhấn / Trạng thái: Tối đa 1 màu trạng thái (success | danger | warning | info).
 */
export const COLORS = {
  brand: {
    primary: '#11025e',
    primaryHover: '#24128f',
    primaryActive: '#0a013b',
    primaryLight: '#eceafb',
    shadow: 'rgba(17, 2, 94, 0.16)',
    ramp: {
      50: '#f6f5fe',
      100: '#eceafb',
      200: '#d9d5f7',
      300: '#bcb4f0',
      400: '#9686e5',
      500: '#6e55d6',
      600: '#11025e',
      700: '#0e024f',
      800: '#0a013b',
      900: '#060126',
    },
  },
  text: {
    main: '#1f2329',
    secondary: '#5a6472',
    muted: '#8a94a3',
    brandDark: '#0a013b',
    brand: '#11025e',
    inverse: '#ffffff',
    danger: '#cf1322',
    success: '#389e0d',
  },
  bg: {
    app: '#f8f9fc',
    card: '#ffffff',
    surface: '#eff1f7',
    sidebar: '#ffffff',
    header: '#ffffff',
    neutralPill: '#f0f2f8',
    brandSoft: '#eceafb',
    inputSoft: '#fbfbfe',
    rowActive: '#f6f5fe',
  },
  border: {
    divider: '#e6e8f0',
    standard: '#d0d4e4',
    brand: '#11025e',
    brandDark: '#0a013b',
    brandSoft: '#d9d5f7',
  },
  input: {
    bg: '#ffffff',
    text: '#1f2329',
    placeholder: '#8a94a3',
    border: '#d0d4e4',
    borderHover: '#11025e',
    borderFocus: '#11025e',
    borderError: '#cf1322',
    bgError: '#fff1f0',
    bgDisabled: '#f5f5f5',
  },
  button: {
    primaryBg: '#11025e',
    primaryHover: '#24128f',
    primaryActive: '#0a013b',
    primaryText: '#ffffff',
    secondaryBg: '#eceafb',
    secondaryText: '#11025e',
    secondaryHoverBg: '#d9d5f7',
    secondaryHoverText: '#0a013b',
    outlineBorder: '#d0d4e4',
    outlineHoverBorder: '#11025e',
    outlineHoverText: '#11025e',
    dangerBg: '#cf1322',
    dangerHover: '#a8071a',
    dangerActive: '#820014',
  },
  status: {
    success: { text: '#389e0d', bg: '#f6ffed', border: '#b7eb8f' },
    warning: { text: '#d48806', bg: '#fffbe6', border: '#ffe58f' },
    danger: {
      text: '#cf1322',
      bg: '#fff1f0',
      border: '#ffa39e',
      hover: '#a8071a',
      active: '#820014',
    },
    info: { text: '#096dd9', bg: '#e6f7ff', border: '#91d5ff' },
  },
  // Chart colors are duplicated as --color-chart-* tokens in src/index.css:
  // SVG stroke/fill attributes cannot take Tailwind classes, so the SVG charts
  // read the hex values from here while the legend swatches use bg-chart-*.
  chart: {
    resolved: '#11025e',
    unresolved: '#9686e5',
    trend: '#0a013b',
    trendDot: '#f8f9fc',
    grid: '#e6e8f0',
    donutInspection: '#060126',
    donutClaim: '#11025e',
    donutApproval: '#9686e5',
    donutAccounting: '#d9d5f7',
    gaugeTrack: '#e6e8f0',
  },
  table: {
    headerBg: '#f8f9fc',
    headerText: '#8a94a3',
    rowHover: '#f6f5fe',
    cellText: '#1f2329',
    cellBorder: '#e6e8f0',
    badgeBg: '#eceafb',
    badgeText: '#11025e',
  },
  // Badge trung tính cho cột trạng thái/mức độ trong bảng, khi giá trị không
  // rơi vào danger/warning/success. Tách khỏi `status` vì đây là "không có
  // trạng thái" chứ không phải một mức độ.
  neutral: {
    bg: '#f3f4f6',
    text: '#4b5563',
    border: '#e5e7eb',
  },
  // Nhóm nút pill dùng cho thanh chuyển sub-tab (InspectionInfoPanel).
  pill: {
    bg: '#f1f5f9',
    text: '#64748b',
    activeText: '#0f172a',
    activeBg: '#ffffff',
  },
  sidebar: {
    bg: '#ffffff',
    border: '#e6e8f0',
    width: 274,
    itemBg: 'transparent',
    itemText: '#1f2329',
    itemIcon: '#1f2329',
    caretColor: '#8a94a3',
    activeBg: '#11025e',
    activeText: '#ffffff',
    activeIcon: '#ffffff',
    activeCaret: '#ffffff',
    submenuContainerBg: '#f8f9fc',
    submenuDivider: '#e6e8f0',
    subitemText: '#5a6472',
    subitemActiveBg: '#eceafb',
    subitemActiveText: '#0a013b',
    subitemActiveBorder: '#11025e',
  },
} as const;

export type ColorPalette = typeof COLORS;
