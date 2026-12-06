import { http, HttpResponse } from 'msw';

// Plan "Đơn vị tính lấy từ danh mục", Phần 3: codes are stored, names are shown.
// BOX is the carton unit whose name was changed to "Hộp"; OLD is switched off but still named; CRATE is not in the catalogue.
export const uom = (code: string, name: string, isActive = true) => ({
  _id: `uom-${code}`, code, name, isActive, areaMm2: null, createdAt: '2026-12-06', updatedAt: '2026-12-06',
});
export const UOM_CATALOGUE = [uom('PIECE', 'Viên'), uom('BOX', 'Hộp'), uom('OLD', 'Thùng cũ', false)];

/** MSW handler for GET /uoms; onRequest sees each request URL; items replaces the default catalogue. */
export const uomCatalogue = (onRequest?: (url: URL) => void, items = UOM_CATALOGUE) =>
  http.get('*/uoms', ({ request }) => {
    onRequest?.(new URL(request.url));
    return HttpResponse.json({
      success: true,
      data: { items, total: items.length, page: 1, limit: 100, totalPages: 1 },
    });
  });
