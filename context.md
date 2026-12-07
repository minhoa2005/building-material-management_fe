## Giao diện kho 3D và kệ nhiều tầng

Kho có một mặt bằng. Trên mặt bằng có các khu và kệ. Mỗi kệ có các tầng xếp theo chiều cao và các khoang theo chiều ngang. Một ô là giao điểm của một tầng và một khoang. Ví dụ, `K04-T01-O02` là kệ K04, tầng 1, ô ngang 2. Mỗi ô lưu trữ chứa tối đa một pallet của một lô. Dùng “Hộp” cho đơn vị đóng gói trên giao diện.

**Thiết kế kệ.** Tại `/warehouses/:id/design`, người có quyền `warehouse_location:create` chọn một kệ hiện có, bấm **Thêm tầng**, nhập chiều cao tầng (mm), khoảng nâng (mm) và số ô. Các ô của tầng mới lấy kích thước mặt đáy từ các khoang đang hoạt động của kệ. Khoảng nâng phải nhỏ hơn chiều cao tầng. Tổng chiều cao các tầng phải nằm trong chiều cao kho. Backend tạo cả tầng trong một giao dịch qua `POST /api/warehouse-locations/rack-tier`. Mở đầu từ [Warehouse3DPage.tsx](src/features/warehouse-3d/Warehouse3DPage.tsx), [RackViewer.tsx](src/features/warehouse-3d/RackViewer.tsx) và [AddRackTier.tsx](src/features/warehouse-3d/AddRackTier.tsx).

**Cất hàng.** Từ 08/12/2026, `/putaways` liệt kê yêu cầu cất hàng nhập mua và điều chuyển trong kho được phân công. Ghi sổ phiếu nhập mua tự tạo yêu cầu cho hàng tốt được nhận sở hữu. Phiếu nhập cũ chưa có yêu cầu vẫn hỗ trợ chuyển vị trí. BF04 chuyển kho là luồng chính. Khi cất ở kho đích, thủ kho bấm **Chọn vị trí bằng bản đồ 3D** để mở sơ đồ, rồi bấm trực tiếp vào một ô trống. So sánh chiều cao pallet gồm đế với chiều cao tầng trừ khoảng nâng. Ví dụ, tầng cao 369 mm, khoảng nâng 120 mm, pallet cao 250 mm thì thiếu 1 mm. Hiện cảnh báo một lần và cho chọn ô khác hoặc **Bỏ qua cảnh báo và cất hàng**. Ô có pallet, ô đang khóa và ô đã chọn cho dòng khác không chọn được. Máy chủ trả `RACK_FIT_WARNING` kèm token; nếu ô và số mm trùng với cảnh báo đang hiện, giao diện gửi lại với `acceptedRackFit` nên một lần bấm hoàn tất. Nếu khác, hiện "Điều kiện thực tế đã thay đổi" và chờ người dùng kiểm lại. Tồn chỉ đổi sau khi máy chủ xác nhận. Xem [PutawayFit.tsx](src/features/transfers/live/PutawayFit.tsx). BF03 chuyển vị trí trong cùng kho là luồng hỗ trợ. Xem [PutawayLocationField.tsx](src/features/transfers/live/PutawayLocationField.tsx) và [quy tắc độ vừa của pallet](src/shared/lib/rackFit.ts).

**Di chuyển nhiều ô — 07/12/2026.** Ở mặt bằng 2D, chọn nhiều ô bằng Ctrl + bấm hoặc Shift + kéo khung, rồi kéo một ô đã chọn (kể cả ở công cụ Chọn) hoặc dùng phím mũi tên để dịch cả nhóm; ở 3D cũng Ctrl/Shift + bấm chọn nhiều ô rồi kéo một ô đã chọn (nhóm từ hai khoang trở lên) hoặc dùng phím mũi tên. Thay đổi nằm trong bản nháp đến khi Lưu và Áp dụng.

**Tạo kệ — 07/12/2026.** Chọn một hoặc nhiều ô lưu trữ chưa có kệ trên màn thiết kế, bấm **Tạo kệ từ N ô**, nhập mã kệ, chiều cao tầng 1 và khoảng nâng; các ô thành khoang 1..n của tầng 1 và đổi mã `{kệ}-T01-O{khoang}` (`POST /warehouse-locations/rack`). Ô chưa có vị trí trong khu lưu trữ được tạo vị trí trước (lưu bản nháp, cần thêm quyền `warehouse_location:create`) rồi mới thành khoang. Ô đã thuộc kệ, ô ở khu không phải khu lưu trữ hoặc không phải ô lưu trữ đang hoạt động được bỏ qua và liệt kê; nếu không ô nào dùng được, nút được thay bằng dòng nêu lý do. Sau đó dùng **Thêm tầng**.

**Xóa ô bằng Delete — 07/12/2026.** Trên màn thiết kế kho, Ctrl/Shift + bấm chọn nhiều ô kệ ở 3D hoặc nhiều ô ở mặt bằng 2D; nhấn Delete (hoặc nút Xóa ô ở khung kệ) xóa ô đã chọn và mọi ô phía trên cùng khoang qua `POST /warehouse-locations/rack-cells/delete`. Ô có hàng chặn cả lượt xóa và báo mã ô. Ở 2D, xóa ô gắn kệ (phím Delete, nút Xóa N ô ở khung nhiều ô, nút Xóa ô, nút Xóa khu vực) xóa toàn bộ kệ cùng mã: mọi khoang, mọi tầng và mọi ô bản vẽ của kệ. Ô bản vẽ không gắn kệ chỉ rời khỏi bản nháp, cần Lưu bản nháp.

**Sơ đồ 3D — 07/12/2026.** Tham khảo bố cục, chiều sâu kệ của mô hình Vinatech, không có shuttle. [rack-model.ts](src/features/warehouse-3d/rack-model.ts) dựng cột, dầm theo chiều cao từng tầng và pallet gồm đế và các lớp hộp từ tồn thực tế. Mỗi dãy có nền và vạch vàng để thấy lối đi, nhãn mã kệ ở trên dãy. Chỉ ô đang trỏ hoặc đang chọn có nhãn mã. Vùng bấm của ô là mặt ngoài nhìn thấy và khối pallet nên bấm tầng nào chọn đúng tầng đó khi các tầng chồng nhau trong góc nhìn.

**Hướng giao diện.** Ưu tiên sơ đồ và thao tác đang làm. Khi chọn kệ, hiện nút thêm tầng, tầng đang chọn và hàng trong ô. Đặt phím tắt, hướng dẫn xoay và chỉnh khu vực trong mục có thể mở rộng. Trên điện thoại, sơ đồ đứng trước công cụ và bảng chi tiết. Thiết kế, API thêm tầng và cảnh báo khoảng nâng đã được kiểm tra local ngày 07/12/2026. Đối chiếu thay đổi trong cả hai repo trước khi triển khai. [Quy tắc giao diện](DESIGN.md) · [Mô hình lưu trữ phía backend](../../BE/building-material-management/git_doc/docs/08_api/RACK_STORAGE.md)

## Purchase order pricing

The purchase order form sends a price unit separately from the ordering unit. Its price options and factors come from the backend. Receipt detail displays the amount returned by the API. See the [native purchasing contract](../building-material-management/git_doc/docs/08_api/NATIVE_MODEL_RUNTIME.md) for the input, receipt, and migration requirements.

## WHMS Goods Issue and returns — current contract, 26 November 2026

Sales has two active paths. New Sales Orders use the delivery schedule and FIFO reservations; Warehouse posts the scheduled Goods Issue, then Sales records customer receipt with recipient, actual time, quantities and evidence. Sales may also create a standalone SALE with an external order reference; a Store Owner who did not create it approves the same issue, then Warehouse picks the source lot and posts it. New Goods Issue-linked Customer Returns show actual source lots and the remaining allowance per lot, with request parts keeping mixed lots separate. SO-linked returns are capped by customer-confirmed quantity less claims; standalone-sale returns use posted quantity less undelivered returns and claims. Warehouse inspection changes no stock; Sales accepts or rejects; Warehouse posts only the accepted quantity. Supplier dispatch creates `GI_SUPPLIER_RETURN` and reduces stock once; Accountant records `ACK_SR` and reconciles/closes without another stock movement. The 8 → 4 → 4 demo uses a separate supplier-return source lot. See [Goods Issue](https://github.com/minhoa2005/building-material-management/blob/main/git_doc/docs/08_api/GOODS_ISSUES.md), [return workflows](https://github.com/minhoa2005/building-material-management/blob/main/git_doc/docs/08_api/RETURN_WORKFLOWS_NATIVE.md), and [demo acceptance](https://github.com/minhoa2005/building-material-management/blob/main/git_doc/docs/09_phat_trien/TRUNG_DEMO_LOCAL.md#nghi%E1%BB%87m-thu-k%E1%BA%BF-ho%E1%BA%A1ch-xu%E1%BA%A5t-b%C3%A1n-v%C3%A0-tr%E1%BA%A3-h%C3%A0ng--25112026).

26 November 2026 — Form layout fixes on main align Goods Issue fields and add 16px row gaps to Goods Issue, manual picking, supplier edit and purchase-order draft forms. The same spacing correction covers account recovery and role creation. The Goods Issue note/action area uses the vertical form gap. See [design spacing rules](DESIGN.md#3-layout-and-hierarchy); source commits `ab51ae4`, `0024839`, and `1626c10`.

20 November 2026 — Receiving fixes: post/reverse/return/transfer mutations invalidate NativeStock, WarehouseLocations and Lots caches. Custody targets are fetched with server type filters across all 100-row pages; a page failure blocks posting. OTHER detail provides reversal with fresh preflight, reason/evidence, busy locking and exact uncertain retry via the existing command hook. Evidence upload blocks concurrent draft submission. The backend preserves measured return packaging and shows Sales only status metadata on linked TRANSFER receipts; lines and warehouse internals may be absent. Contract: ../building-material-management/git_doc/docs/08_api/GOODS_RECEIPTS.md.

18/11/2026 — The Kho 3D slot editor can select an existing active location by code or name from the current warehouse detail. Optional `locationId` stays in the draft/applied layout; clearing a link or removing a design slot does not change the operational location or stock. Backend contract: `git_doc/docs/10_Kho3D/STAGE2_ZONES.md`.

18/11/2026 — Warehouse forms and detail views display dimensions in metres and convert exactly to the API millimetre fields. Location height comes from the selected warehouse; picking can be selected only for STORAGE. Warehouse design accepts decimal door offsets and permits zones with staging function outside the outline. Backend contract: `git_doc/docs/10_Kho3D/STAGE2_ZONES.md` and `git_doc/docs/08_api/HIEUDT_WAREHOUSE_SCOPE.md`.

18/11/2026 — BF03 optional “Thùng nguyên + viên rời”: quantity cell stacks cartons above loose pieces and shows total. One form row submits up to two positive SEALED/LOOSE items using optional packagingState; edit merges them and detail/confirmation/history label them independently. Separate stored category caps, no automatic opening or OPEN substitution. Preserve partial trips, versions and exact uncertain retries. Deploy paired BE/FE; no migration. Canonical ../../BE/building-material-management/git_doc/docs/08_api/location-movements/README.md#mixed-sealed-cartons-and-loose-pieces--18-november-2026.

17/11/2026 — BF03 MoveForm shows Thùng nguyên / Trong thùng mở / Hàng rời inside Tồn tại vị trí. Exact sums use stored SEALED counts and OPEN/LOOSE quantities, independently of current conversions; unknown or inconsistent packaging shows Chưa đủ dữ liệu đóng gói. Display only; no extra query, schema or command change. Canonical ../../BE/building-material-management/git_doc/docs/08_api/location-movements/README.md#source-packaging-breakdown--17-november-2026.

17/11/2026 — UC43/44 inventory list requests view=summary and shows seven overview columns with an explicit Xem link; Sales omits physical/quality/owner columns. Details retain permitted quantities and request movement history only when opened with stock_movement:read. Excel keeps default full API. BE batches stock reads/locks, projects used fields and reads detail directly by ID. Canonical ../../BE/building-material-management/git_doc/docs/08_api/HIEUDT_WAREHOUSE_SCOPE.md#inventory-list-and-detail-performance--17-november-2026. Deploy paired FE/BE; no schema/index/migration/online write.

17/11/2026 — BF04 details group documents, tasks and variance behind Đơn phiếu / Nhiệm vụ / Báo cáo buttons. Destination assignment is mandatory for report creation. GOOD receipt posting automatically creates a waiting PUTAWAY TO; /transfer-tasks/:id loads projected source lines and destination-only mode=locations, selects STORAGE targets and confirms once with retained version/key on uncertain retry. Historical no-task receipts explicitly open/create/reuse via /receipts/:id/putaway; opening lists never writes. Full completion is automatic; only reasoned partial closure remains manual. Canonical ../../BE/building-material-management/git_doc/docs/08_api/transfers/BF04_API.md#main-flow. Deploy paired BE/FE together; no online migration/backfill.

17/11/2026 — BF04 dispatch creation is exclusive to /goods-issues/create, reason TRANSFER. Request details retain linked dispatches/receipts and navigate with a preselected approved request, without loading source stock or embedding creation. Existing stock_transfer:dispatch accounts can open this form for TRANSFER only; unrelated issue reasons retain goods_issue:create. Pending/uncertain creation locks reason/source/quantities and preserves retry payload/key. Canonical ../../BE/building-material-management/git_doc/docs/08_api/transfers/BF04_API.md#main-flow.

17/11/2026 — BF04 review/edit: requested quantities show entered units; operational quantities show historical base units. Existing rows allow quantity/unit edits before approval, preserving versions/retry and server checks. Date sits below destination alongside reason. Canonical ../../BE/building-material-management/git_doc/docs/08_api/transfers/BF04_API.md#review-and-edit-presentation--17-november-2026.

22/11/2026 — BF04 create and edit step 2: choosing a lot reveals a multi-bin allocation form within the existing source-stock options query. Enter base-unit quantities per bin. Compare each quantity with available stock and the sum with the converted requested quantity before saving. The user can save a partial allocation while keeping the full request quantity. Saved allocations appear on the request and Goods Issue form, which uses planned bins first and fills the unallocated remainder from the same lot. Unspecified-lot requests remain available. Contract ../../BE/building-material-management/git_doc/docs/08_api/transfers/BF04_API.md#source-locations-on-transfer-requests--22-november-2026.

17/11/2026 — BF04 create step 2: show source on-hand/available stock as Viên/Thùng/Pallet equivalents for selected product/lot, reusing stock options without another API call. Batch conversions override product defaults; missing factors are explicit. Clear stale stock during source changes, preserve exact arithmetic and request posting guards. Contract ../../BE/building-material-management/git_doc/docs/08_api/transfers/BF04_API.md#request-creation-stock-preview--17-november-2026.

17/11/2026 — BF03/BF04 projections: interactive lists and receivable-dispatch picker request view=summary; lightweight presentation no longer requires items/version/creator. Details keep operational fields; Excel uses default full view with line quantities/units. Contract ../../BE/building-material-management/git_doc/docs/08_api/TRANSFER_PERFORMANCE.md. Deploy paired FE/BE together.

17/11/2026 — BF03/BF04 performance: source stock options load only for approved actionable transfer requests; destination uses mode=locations (no stock payload). BF03 presentation uses indexed lookups and grouped exact ledger quantities. Retry, mutation invalidation and transactional server guards unchanged. Contract ../../BE/building-material-management/git_doc/docs/08_api/TRANSFER_PERFORMANCE.md. Deploy paired FE/BE together.

17 November 2026 — Customer details are document snapshots: new sales orders enter customerName and optional customerPhone directly. Customer return requests select warehouse and source lines, inherit customer details, and can combine several issue lines from one request, warehouse and intake mode. Standalone and historical returns each use one source document. The customer-return detail links to readable purchase requests and source goods issues. Historical delivery verification enters customer name/phone from the external document. Legacy IDs remain read-compatible; no customer catalogue record is created. Contract: ../building-material-management/git_doc/docs/08_api/CUSTOMER_DOCUMENT_SNAPSHOTS.md.

17 November 2026 — Historical implementation snapshot, later superseded for current sales by the 25 November schedule and standalone SALE paths above. At that point, new sales used Sales Order → direct Phiếu xuất kho without picking or delivery orders; Sales recorded evidenced customer receipt and Warehouse received unreceived goods inline. New CR inspection recorded facts without custody, Sales accepted/rejected, and Warehouse posted only accepted quantity. The then-current sidebar hid issue-request, picking and delivery screens, with Sales starting at `/orders`. Keep this description for records created under that mode. Current contracts: [Goods Issue](https://github.com/minhoa2005/building-material-management/blob/main/git_doc/docs/08_api/GOODS_ISSUES.md), [returns](https://github.com/minhoa2005/building-material-management/blob/main/git_doc/docs/08_api/RETURN_WORKFLOWS_NATIVE.md), and [setup](https://github.com/minhoa2005/building-material-management/blob/main/git_doc/docs/09_phat_trien/SIMPLIFIED_SALES_SETUP.md).

17/11/2026 — Kho 3D: chọn/tìm/kéo pallet trong ô ở cả 2D/3D, nhập X/Y, snap 0,05 m khi kéo, Esc hủy và undo chung; ẩn/hiện tường, giữ camera khi sửa pallet. Chỉ sửa phương án x/y, không BF03/tồn. Hợp đồng ../../BE/building-material-management/git_doc/docs/10_Kho3D/STAGE4_PALLET_PLACEMENT.md.

17/11/2026 — Kho 3D: thêm lớp hàng nhiều mã/lô/số thùng trong phương án, measuredCargoHeight chỉ phần hàng cộng cao đế; actualHeight lịch sử vẫn tổng cao. Vượt cao chỉ cảnh báo, được lưu/áp dụng. Tọa độ pallet local trong ô, xoay theo khu; chưa ghi tồn. Hợp đồng ../../BE/building-material-management/git_doc/docs/10_Kho3D/STAGE3_PALLET_LAYERS.md.

17/11/2026 — BF03 chuyển nhiều lần theo quyết định người dùng: OPEN→PARTIAL→CONFIRMED, nhập lượng thực chuyển từng dòng/từng lần, theo dõi còn lại từ ledger. Hủy chỉ phần chưa chuyển, giữ lịch sử đã ghi; sửa kế hoạch chỉ trước chuyến đầu. Không tự mở thùng. Hợp đồng ../../BE/building-material-management/git_doc/docs/08_api/location-movements/README.md.

17/11/2026 — Xuất hàng được mở thùng và nhập lẻ số thùng theo quyết định người dùng. Ví dụ 1,5 thùng × 4 viên = 6 viên; vẫn kiểm lượng nguyên theo ĐVT gốc. Lưu snapshot quy đổi hiện hành và phần OPEN còn lại; volumeUpperBoundMm3 là giới hạn thể tích bảo thủ, không giả số đo. Chỉ bật cho xuất bán/xuất khác, BF04 picking/dispatch, trả NCC và thực hủy; BF03/nhập kho giữ quy tắc cũ. Xem ../../BE/building-material-management/git_doc/docs/08_api/GOODS_ISSUES.md.

16/11/2026 — Historical Goods Issue design: the reason-first form allowed manual Sale references and pending Sales-created issues. The 17 November SO-linked decision temporarily rejected new standalone SALE creation; the 25 November implementation restored it with approval by a Store Owner other than the creator, followed by Warehouse picking and posting. Existing standalone SALE records remain readable and returnable. Current contract: https://github.com/minhoa2005/building-material-management/blob/main/git_doc/docs/08_api/GOODS_ISSUES.md.
16/11/2026 — Historical UC-69–72 Goods Issue baseline: `/goods-issues` list/detail; `/goods-issues/create` drafts from OD; UC-72 edits/cancels drafts, creates/confirms picking and posts handover. Current standalone and scheduled flows are described in the contract above. The current direct-return mode does not use customer custody, and supplier ACK/closure does not post stock a second time.

16 November 2026 — Excel exports and Tồn đầu kỳ: operational lists export all matching pages to real XLSX with the existing authenticated scope/filters. /opening-stocks supports template, file preview, draft/catalogue creation and Owner self-confirmation. Only Owner may use opening stock, and each warehouse can be initialized once, including an empty warehouse. New opening_stock:read/create/post grants require additive local backend setup. Canonical contract: ../review-latest-be/git_doc/docs/08_api/EXCEL_AND_OPENING_STOCK.md. Existing local issue-request and adjustment screens retain their local source; this export work does not migrate those workflows. No remote rollout.

15 November 2026 — customer returns, supplier returns and defects use explicit quantity progress and current remaining caps. Physical quantities start blank, including customer-return receipts. CR creation can split the same sale source into separate request parts for independent inspection and acceptance; defect proposals can split one held source into different dispositions. Both validate combined caps. Refused CR parts remain eligible for handback after the accepted parts are received. Carton/piece entry and display use packaging snapshots; area display uses only an existing historical area conversion and never increases stock by rounding. Current contract: ../building-material-management/git_doc/docs/08_api/RETURN_WORKFLOWS_NATIVE.md.

14 November 2026 — user decision: non-GOOD purchase inspection must use CUSTODY. Posted supplier custody detail exposes a per-line “Tạo đề nghị trả NCC” action through server capabilities. Enter quantity/reason, create the normal supplier-return proposal using the custody item/balance, then navigate to supplier agreement. Supplier dispatch generates CustodyRelease; no DefectReport is created. Canonical contract: ../building-material-management/git_doc/docs/08_api/RETURN_WORKFLOWS_NATIVE.md.

> **Nhập kho — 12/11/2026.** Danh sách và chi tiết dùng API gộp cho năm loại phiếu. Kiểm hàng và tạm giữ có màn hình riêng. Khách trả, giao thất bại và điều chuyển mở form tập trung từ chứng từ nguồn. Xem [hợp đồng GoodsReceipt](../be/git_doc/docs/08_api/GOODS_RECEIPTS.md).

> 12/11/2026: /warehouses đã bổ sung quản lý danh mục kho cửa hàng từ API thật: xem số vị trí, tạo/cập nhật kho, đổi trạng thái; dùng warehouse_location:create/update, mã kho bất biến và expectedUpdatedAt/idempotencyKey.

> Chứng từ mới dùng `_id = documentNo` theo [hợp đồng định danh](../be/git_doc/docs/08_api/DOCUMENT_IDENTITIES.md). FE hiển thị `documentNo` và gửi nguyên ID chứng từ do BE trả về. ID kho, sản phẩm, lô, vị trí và dòng vẫn là ObjectId. Chứng từ cũ có thể tiếp tục trả ObjectId.

> 12/11/2026: [Phạm vi HieuDT 20 UC theo bảng mới](../../BE/building-material-management/git_doc/docs/08_api/HIEUDT_WAREHOUSE_SCOPE.md). Routes kho/vị trí, tồn và nhật ký đọc API warehouse-stock; bỏ fallback seed/localStorage ở các màn đang dùng. Tạo/sửa/trạng thái vị trí có quyền thật/version/idempotency; BF04 có trả sửa/gửi lại, giữ hàng từ phiếu xuất nháp, hủy nháp, nhận hỗn hợp từng phần và review chênh lệch bằng chứng từ thật. Các tính năng 18 UC trước giữ nguyên, không dùng bảng cũ làm phạm vi giao mới.

> 11/11/2026: BF03 hiển thị kho và vị trí nguồn/đích bằng mã/tên từ DTO đọc; BF04 hiển thị kho nguồn/đích bằng mã/tên. fromLocationId/toLocationId vẫn riêng cho thao tác sửa; không dùng ObjectID làm nhãn dự phòng.

> **22/11/2026 — Kiểm kê tách Kế hoạch/Phiếu, bỏ đếm mù và phương án (quyết định người dùng sau phản hồi giảng viên; hợp đồng [STOCKTAKE_PLANS](../building-material-management/git_doc/docs/08_api/STOCKTAKE_PLANS.md) và [STOCKTAKE_LIFECYCLE](../building-material-management/git_doc/docs/08_api/STOCKTAKE_LIFECYCLE.md)):** FE có hai thực thể. **Kế hoạch kiểm kê** (`/stocktake-plans`, API `/stocktake-plans`: danh sách có thẻ Đến hạn/Sắp đến hạn/Quá hạn, lập kế hoạch Tháng/Quý/Năm, chi tiết có Tạm dừng/Tiếp tục/Kết thúc/Cập nhật và nút "Tạo phiếu kiểm kho từ kế hoạch") và **Phiếu kiểm kho** (`/stocktakes`, trước là "đợt kiểm kê"). Màn đếm là MỘT bảng nội tuyến trên chi tiết phiếu khi COUNTING (dòng từ `lines[]`, ô "Số lượng thực tế" luôn hiện, lưu khi rời ô/Enter, vị trí chọn một lần ở thông tin chung và nhóm dòng theo vị trí); số sổ hiển thị ngay khi COUNTING (không còn đếm mù/ẩn số sổ). Owner xử lý ở RECONCILING bằng "Yêu cầu đếm lại" (`/recount`) hoặc "Duyệt chênh lệch" (`/approve-differences`, từng dòng hoặc tất cả, lý do dòng chỉ là nhãn tùy chọn, không còn "Lý do chốt"); duyệt một phần giữ phiếu RECONCILING. Luồng phương án xử lý/duyệt phương án/thực hiện/chốt/mở lại đếm đã bỏ; phiếu cũ PENDING_APPROVAL/APPROVED/IN_PROGRESS chỉ có banner và đường "Yêu cầu đếm lại", lịch sử phương án chỉ đọc (`/adjustments`, tiêu đề "Lịch sử phương án", không có thao tác duyệt/thực hiện; từ 23/11/2026 không còn trong menu, chỉ mở bằng URL; lịch sử duyệt mới xem ở lịch sử dòng của phiếu và báo cáo kiểm kê & điều chỉnh). Ô "Số lượng thực tế" mặc định nhập theo ĐVT gốc; dòng có sản phẩm nhiều đơn vị đếm được (`lookups.conversions`) có thêm ô chọn đơn vị nhỏ, số gõ ở đơn vị khác được quy đổi chính xác để xem trước và gửi kèm `quantityEntries`, còn số sổ/chênh lệch luôn theo ĐVT gốc. Form "Hàng phát hiện ngoài sổ" hiện ĐVT của lô (`uomCode/uomName` của `GET /lots`) ngay khi chọn lô; từ 23/11/2026 form không hỏi chất lượng/chủ sở hữu (luôn gửi `GOOD`/`STORE`, hàng hỏng đi luồng hàng lỗi) và vẫn mở khi đang đếm lại. Owner có thể tích dòng khớp sổ để "Yêu cầu đếm lại"; "Duyệt chênh lệch" chỉ áp dụng dòng có chênh lệch. Phiếu đếm in không có cột chất lượng/chủ hàng (thẻ chỉ hiện khi không phải hàng tốt của cửa hàng) và có bảng hàng phát hiện riêng trong từng vị trí. Chi tiết kế hoạch có hành động "Tạo lại phiếu cho kỳ này" (`periodNo` trong `generate`) cho kỳ nằm trong `regenerablePeriodNos`. Vị trí/tồn bị khóa kiểm kê (`lockedByStocktake`) hiện thẻ "Đang khóa kiểm kê" và không chọn được (ngoại lệ: báo hàng lỗi nguồn kiểm kê vẫn chọn được dòng tồn đã khóa). Mọi số lượng kiểm kê hiển thị kèm ĐVT (`uomName`/`uomCode`) qua `formatQuantity`/`formatDecimal` ở `src/shared/lib/format.ts`; giá phải kèm tiền tệ qua `formatCurrency(amount, currencyCode)`. Các mô tả UC-95…UC-105 và BF-05 bên dưới là lịch sử trước ngày này khi mâu thuẫn.

> 22/11/2026 (backlog FE): `formatCurrency` (`src/shared/lib/format.ts`) không còn mặc định VNĐ âm thầm. Không có mã tiền tệ thì hiển thị `(thiếu tiền tệ)`; chỉ entity VND-only (mock/form ghi nhãn "VNĐ", ví dụ yêu cầu xuất kho, PO/đề nghị bổ sung, dashboard Owner) truyền tường minh `VND_ONLY` hoặc mã `VND`. Màn gọi API dùng `currencyCode` của bản ghi. Số lượng luôn qua `formatQuantity` với ĐVT của chính dòng. Danh sách hàng tồn của Báo cáo hàng lỗi vẫn chọn được dòng bị khóa kiểm kê và hiện nhãn "Đang khóa kiểm kê — vẫn chọn được để báo hàng lỗi". Khách hàng của đề nghị khách trả hàng lấy từ chứng từ nguồn (không còn ô chọn khách riêng). Build tách chunk `three`; `exceljs` và 3D chỉ tải khi dùng.

> 11/11/2026: BF03 chuyển sang bảng chọn theo kho/vị trí nguồn, tìm tên/SKU/lô, chọn dòng hoặc toàn bộ vị trí, đích chung; chỉ số nguyên và không mở thùng. Local review BE port3001, FE .env.development.local VITE_API_PROXY_TARGET=http://127.0.0.1:3001; chưa rollout dữ liệu quy đổi lên wmsd_database.

> 10/11/2026: [Hợp đồng 18 UC HieuDT, ba iteration](../../BE/building-material-management/git_doc/docs/08_api/HIEUDT_ITERATIONS_NATIVE.md) là nguồn hiện hành cho các màn /orders, /outbound-deliveries, /picking-tasks, /location-moves, /transfers, /stocktakes và báo cáo vận hành. Các màn này gọi API native; dùng permissions thật, version và idempotency khi ghi. Nhánh HieuDT đã gộp main và khôi phục công việc đang sửa. Build/component tests không thay thế browser E2E; dữ liệu đầu vào phương án kiểm kê và cấu hình upload vẫn phải sẵn sàng.

# WMSD — Agent context FE

Local development (11/11/2026): Vite serves port 3334 and proxies `/api` to `http://127.0.0.1:3000`, matching backend PORT=3000. A refused connection/502 requires checking the backend listener and proxy target. An unauthenticated `/api/auth/me` returns 401 when transport works.

> **Quy đổi trên chi tiết sản phẩm — 09/11/2026.** Tab **Quy cách đóng gói & Quy đổi** hiển thị `currentConversions` của lô đã xác minh được tạo gần nhất, hoặc cấu hình cấp sản phẩm theo điều kiện dự phòng của BE. Tab **Lịch sử quy đổi** hiển thị danh sách phiên bản riêng. Xem [hợp đồng Conversion](../be/git_doc/docs/08_api/CONVERSIONS.md).

> **Phân quyền RR và nhận mua — 07/11/2026.** Form RR lấy lô từ `/replenishments/options/lots` theo sản phẩm, kho và RR đang sửa. Bộ lọc NCC dùng `/purchase-orders/supplier-options`. Tab kiểm nhận dùng `batches` từ `inspection-context`. Route và sidebar RR, PO, phiếu nhập và UOM kiểm permission thực tế trong phiên. Các thao tác giữ hộ, đảo nhập và put-away kiểm từng quyền và dữ liệu phạm vi BE cung cấp. Chi tiết ở [hợp đồng RR](../be/git_doc/docs/08_api/REPLENISHMENT_COVERAGE.md) và [Iteration 1 native](../be/git_doc/docs/08_api/ITERATION1_NATIVE_2026-11-06.md).

> **RR coverage — 07/11/2026:** [Hợp đồng native](../be/git_doc/docs/08_api/REPLENISHMENT_COVERAGE.md): nguồn SO/WIR/ngưỡng/kiểm kê, evaluate chỉ đọc, decimal strings enteredUnit/lotId; RR thủ công tương tự cần xác nhận nhu cầu độc lập và giải trình. Form/PO giữ input khi409 và giữ nguyên key/payload khi retry chưa rõ kết quả. Nguồn response có định danh server suy ra; input chỉ gửi trường source contract. Ngày cần dùng Asia/Saigon.


> **PO draft actions — 05/11/2026:** PO detail offers Edit draft and Confirm PO to Accountants with `purchase_order:update` when the server supplies scoped `draftEdit` data. Editing preserves saved line IDs, RR/approval references and entered decimal strings; supplier and expected date are editable, receiving warehouse stays fixed. PUT saves DRAFT; POST /confirm opens the PO for Warehouse receiving. Both use expectedVersion/operationKey, refresh purchase/replenishment queries on success, preserve input on errors and reuse the exact pending request on uncertain network outcomes. Other roles and non-DRAFT POs have no draft actions.

> **Quyết định phân quyền nhận mua — 05/11/2026:** Owner và Accountant xem toàn bộ PO, kiểm nhận, GR và put-away mua ở mọi kho. Trang chi tiết GR và tab xếp kệ trong PO hiển thị tiến độ, vị trí và chi tiết task cho hai vai trò ở chế độ xem; các nút tạo/xác nhận/hủy put-away và post GR chỉ dành cho Warehouse. Backend vẫn kiểm role + permission, phạm vi mua cho read và kho được giao cho command. Cấp bổ sung quyền cho tài khoản có sẵn bằng `npm run seed:purchase-read-permissions` ở BE; không dùng đồng bộ toàn bộ role để ghi đè quyền khác. Quyết định này thay giới hạn đọc put-away Accountant trong các thẻ baseline phía dưới.

> Quyết định 03/11/2026: bỏ hoàn toàn ARRIVAL và traversal nhận mua cũ. Nhận mua chỉ PO → PO_INSPECTION → GR_PURCHASE; GR bắt buộc PO/inspection/supplier refs. INSPECTION chung chỉ giữ cho CR/FD. Receipt list/detail FE đọc API mới, đã xóa stores/forms nhập mua localStorage. DB local sep490 được tạo lại; ghi chú legacy bên dưới là lịch sử đã bị quyết định này thay thế.

> Tiến độ 03/11/2026: PO detail có ReceivingWorkspace dùng API thật cho list/create/update/confirm inspection, review/post GR và cancel draft; chọn lotId thật, quantity chuỗi, clientLineKey/đích GR được lưu, retry lỗi mạng giữ key/payload trong phiên. Header-only draft được phép. Chưa có UI custody resolution/put-away mua, receipt standalone vẫn là demo; xem BE docs/po-receiving-proposal/IMPLEMENTATION.md để biết giới hạn chính xác.

> Contract BE nhận mua mới 02/11/2026: form PO_INSPECTION theo từng chuyến; confirm ghi custody NCC và sinh tối đa một GR draft, post GR riêng chuyển lượng ACCEPT sang STORE. Direct PO/inspection/supplier refs và deliverer snapshots; API `/api/po-inspections`, `/api/purchase-receipts`, `/api/purchase-orders/:id/inspection-context` và `/:id/inspections`. Warehouse assigned write, Owner/Accountant scoped read. FE chưa nối UI trong gói này; khi nối dùng ID/version/key thật, giữ input khi lỗi, nhận decimal strings và không tự coi confirm inspection đã tăng owned/available. Contract tại [IMPLEMENTATION.md](../be/docs/po-receiving-proposal/IMPLEMENTATION.md). Quyết định này thay chain ARRIVAL/INSPECTION mua mới trong các ghi chú lịch sử phía dưới; CR/FD và put-away không đổi trong gói nhận mua.

Contract native BF03/BF04 cập nhật 07/11/2026: xem
[BF03](../../BE/building-material-management/git_doc/docs/08_api/location-movements/README.md)
và [BF04](../../BE/building-material-management/git_doc/docs/08_api/transfers/BF04_API.md).
BF03 chỉ OPEN/CONFIRMED/CANCELLED, creator confirm trọn lệnh một lần. BF04 UI
đã dùng form chỉ chọn kho nguồn/kho đích, sản phẩm/lô và số lượng theo đơn vị
quy đổi; options trả quy đổi hiện hành để hỗ trợ viên/thùng/pallet. Sau khi
duyệt, UI tách tạo phiếu xuất khỏi tạo TO lấy hàng, rồi giữ các bước nhận,
cất hàng, đối soát và xuất bổ sung theo permission + kho. `options.sourceWarehouseIds`
giới hạn kho thao tác, danh mục warehouses cho chọn kho đích. Payload dùng
enteredUnit và decimal string, bỏ conversionId cũ.
Các mô tả baseline bên dưới cần đối chiếu hợp đồng này khi có khác biệt.

> Phạm vi file: frontend React tại src/fe. Dùng để code UC theo baseline 3.3.0, không phải tài liệu dịch ngược code thành SRS. **Không tự commit.**

Đọc cùng [BE context](../be/context.md) khi thay API/permission/quantity/source contract. Hai file có phần nghiệp vụ chung để mỗi agent đọc độc lập, phần thiết kế triển khai và thẻ UC khác nhau theo vai trò.

Chỉ mục: [Bối cảnh](#1-bối-cảnh-và-cách-dùng) · [Quyền](#2-ngôn-ngữ-nghiệp-vụ-và-quyền) · [Bất biến](#3-bất-biến-cần-bảo-vệ) · [Trạng thái/lỗi](#4-trạng-thái-và-lỗi-dùng-chung) · Quy tắc code mục 5 · Git mục 6 · Từng UC mục 7 · Checklist mục 8 · Nguồn/hash mục 9.

## 1. Bối cảnh và cách dùng

WMSD (SEP490_G56) phục vụ cửa hàng gạch ốp lát Tân Thương: quản lý hàng thực tế theo kho/vị trí/lô/tone/calibre, nhu cầu bổ sung, mua và nhận hàng, xuất/giao, hàng lỗi, trả hàng, điều chuyển, kiểm kê và truy vết. Phạm vi một cửa hàng; khảo sát ghi nhận từ ba kho. Không suy ra tên, địa chỉ, khoảng cách hoặc đủ nhân sự ở từng kho từ dữ liệu demo.

Đây là context để agent **thực hiện chức năng**: đọc phần quy tắc chung, phần kiến trúc của repo này và thẻ UC cần làm; lần theo UC liên quan để không phá chuỗi nguồn. Không coi tài liệu này là bằng chứng chức năng đã chạy. Mỗi thẻ UC gồm quyền, đầu vào, xử lý, hiệu ứng và hướng dẫn triển khai riêng cho repo.

Baseline nghiệp vụ **3.3.0 (quyết định 27/10/2026)**; quy trình và thiết kế được đồng bộ theo đề xuất bổ sung hàng/Notification/form1.4.0. Giữ 8 BF, 9 nhóm FE-01–09, 5 role, **130 UC ACTIVE**, BR-01–33, SC-01–31 =28 active/3 retired. Lịch sử A1/B1/C2 của3.1.0 vẫn áp dụng.

### Nguồn và cách giải quyết mâu thuẫn

| Nguồn | Phần agent cần dùng |
|---|---|
| [Quy trình VI](../be/git_doc/docs/02_nghiep_vu/de_xuat_quy_trinh_2_VI.md) | mục 3–4 quyền/luồng, mục 8 BR, mục 11 nghiệm thu, mục 15 chứng từ/trạng thái, mục 17 A1/B1/C2 |
| [Quy trình EN (đã đọc và đối chiếu)](../be/git_doc/docs/02_nghiep_vu/de_xuat_quy_trinh_2_EN.md) | mục 3–4 Eight To-be processes và EX-01–05, mục 6 permissions, mục 8 BR, mục 11 acceptance, mục 15/17 |
| [Report 3](../be/git_doc/docs/01_bao_cao/WMSD_Report3_Fix.docx.txt) | I.4.4 ma trận quyền; II đặc tả từng UC; III SC; IV NFR; V BR/MSG |
| [Thiết kế chi tiết](../be/git_doc/docs/03_thiet_ke/WMSD_Thiet_ke_he_thong_chi_tiet.md) | mục 5–8 model/trạng thái/transaction/API; mục 11 R-01–26; mục 14 nghiệm thu; phụ lục 130 UC |
| [Thiết kế dữ liệu VI](../be/git_doc/docs/03_thiet_ke/de_xuat_database_design_VI.md) | mục 2 MongoDB; mục 3.4/3.6 A1/B1/C2; mục 4 ràng buộc; mục 6 T01–T56 |
| [DDL tham chiếu](../be/git_doc/docs/03_thiet_ke/WMSD_SQL_schema.sql) | 84 bảng/2 view để đối chiếu; không chạy như migration MongoDB |
| [Report 1](../be/git_doc/docs/01_bao_cao/WMSD_Report1_Fix.docx.txt) | bối cảnh, phạm vi, FE và giới hạn |
| [Report 2](../be/git_doc/docs/01_bao_cao/WMSD_Report2.docx.txt) | Software Configuration Management: nhánh theo việc, peer review, UC/task, kiểm tra trước merge |
| [Hậu kiểm 25/10](../be/git_doc/docs/07_ra_soat/Ket_qua_dong_bo_tai_lieu_2026-10-25.md) | quyết định đã đồng bộ; mục 6 là trạng thái Mermaid mới hơn mục 1–5 |
| [README tài liệu](../be/git_doc/README.md) | chỉ mục và thứ tự tài liệu hiện hành |

Quyền/nghiệp vụ hiện hành ưu tiên quy trình VI **và EN** cùng baseline, đối chiếu Report 3 và thiết kế chi tiết. Cấu trúc/syntax/contract đang chạy lấy từ code thực tế; các API gắn [TK] trong thiết kế là đề xuất. Nếu code lệch nghiệp vụ, ghi nhận độ lệch và sửa đúng phạm vi UC; không biến mock hoặc bug thành quy tắc. Nếu hai nguồn chuẩn thực sự bất đồng ở quyết định chưa chốt, nêu chính xác điểm bất đồng trước khi thực hiện phần phụ thuộc.

Không dùng đề xuất 7 quy trình, tài liệu đánh giá cũ hoặc draw.io snapshot 3.0.0 để khôi phục quyền/luồng cũ. Mermaid hiện hành đã đồng bộ; hình draw.io cũ chỉ tham khảo. Không cần duyệt web để suy đoán lại quyết định của cửa hàng.

### Ranh giới sản phẩm

- SO là bản sao của đơn MISA/giấy tờ/nguồn ngoài đã xác minh; không có live MISA hay API đồng bộ bán hàng.
- WMSD không tính giá bán/chiết khấu, báo giá, hóa đơn nội bộ/thuế, thu/chuyển tiền, công nợ, hoàn tiền hay kế toán. UC-122 chỉ tham chiếu kết quả ngoài; UC-130 chỉ Sales xác nhận đã nhận đủ tiền bên ngoài.
- Không tự thêm vai trò mua hàng/tài xế/khách/NCC, portal đối tác, ủy quyền động, tài khoản chung, route optimization, native/offline app, AI dự báo hoặc tự đặt PO.
- Chỉ cấu hình hữu hạn như quy đổi/ngưỡng tối thiểu; không mở rộng thành general policy editor. Không mặc định thời hạn trả 7/15/30 ngày, hệ số SKU hay calibre thực tế chưa có chứng cứ.
- Chỉ triển khai 130 UC trong catalogue hiện hành. Không thêm chức năng giá bán, hóa đơn nội bộ, hoàn tiền hoặc Owner duyệt trả NCC; mã được đánh lại liên tục theo catalogue hiện hành.

### Tám quy trình khi thực hiện chức năng

| BF | Chuỗi thực hiện và UC chính |
|---|---|
| BF-01 | RR UC-03 → Owner UC-06 → Accountant PO UC-09 → Warehouse arrival/GR UC-16/37. PO cập nhật lượng nhận khi phiếu nhập POSTED. Kho chuyển hàng lên kệ bằng BF03 qua UC-45/46. |
| BF-02 | Warehouse defect/hold UC-75 → Owner disposition UC-77 → Warehouse execute UC-78 ngoài freeze; SR đi BF-08; B1 chỉ UC-104/105. |
| BF-03 | Warehouse TO-RELOCATE UC-49/50 giữa hai vị trí cùng kho; không Owner/TR. |
| BF-04 | Warehouse TR UC-53 → Owner UC-54 → TD draft/picking/handover UC-55 → receiver độc lập MWTR UC-120 → put-away/Owner variance UC-56 → đủ điều kiện toàn TR mới đóng. |
| BF-05 | Từ 22/11/2026: Owner lập Kế hoạch kiểm kê (hoặc phiếu ad-hoc UC-95) → tạo Phiếu kiểm kho từ kế hoạch → Warehouse freeze/snapshot UC-96, nhập số lượng thực tế trong bảng đếm UC-97, sheet UC-121, reconcile UC-98; mistaken empty-location confirmations use an append-only correction with reason/evidence → Owner yêu cầu đếm lại hoặc duyệt chênh lệch từng dòng (UC-104/105 gộp: `approve-differences`, không còn phương án UC-102/103); B1 giữ khóa tới khi mọi dòng được duyệt. |
| BF-06 | Sales SO UC-59/60 → WIR UC-124 → OD UC-64 → Warehouse GI draft/picking/PGI UC-67/68/71 → photo POD UC-129 → Sales PAY-CFM UC-130. |
| BF-07 | CR từ khách đã nhận: Sales UC-81 → Warehouse custody/inspection UC-84 → Sales ordinary hoặc Owner exception UC-82 → Warehouse GR-CR UC-86. FD chưa POD: Warehouse UC-84/86 GR-FD → tái mở ròng cùng commit → Sales chọn chờ/giao lại/hủy phần đủ điều kiện. |
| BF-08 | Warehouse SR UC-90 → Accountant agreement  → Warehouse actual GI-SR UC-91 → Accountant ACK/reconcile /close UC-92 → external reference UC-122; không Owner. |

## 2. Ngôn ngữ nghiệp vụ và quyền

Quyết định 28/10/2026: Mỗi user bắt buộc có đúng một role trong OWNER/SALES/WAREHOUSE/ACCOUNTANT/ADMIN, kể cả tài khoản inactive; một role có thể được gán cho nhiều user. Quyền chỉ lấy từ role hiện tại, không cộng gộp quyền hoặc cho người dùng chọn role hoạt động trong phiên. Phạm vi kho vẫn là nhiều kho được phân công. Đổi role chỉ áp dụng cho yêu cầu tiếp theo, không thay danh tính và quyết định lịch sử.

| Khái niệm | Quy tắc khi code |
|---|---|
| Warehouse / location | Kho vật lý khác receiving/storage/staging/quarantine/custody location trong cùng kho. |
| Product / lot | SKU khác lô; nhận dạng lô gồm product + manufacturer lot + tone + actual calibre. Nominal size không chứng minh calibre. Lô UNKNOWN chưa đủ điều kiện cấp hàng. |
| Quality | PENDING / GOOD / DAMAGED / BLOCKED; không dùng IN_TRANSIT làm quality. Bao bì SEALED/OPENED/TORN/UNKNOWN/LOOSE là chiều độc lập. |
| Ownership / custody | Hàng STORE thuộc tồn sở hữu; hàng khách/NCC giữ hộ theo owner riêng, ngoài owned/available. Quarantine không tự chuyển chủ hàng. |
| On-hand / transit | On-hand STORE gồm receiving/storage/staging/quarantine. Transit theo từng TD line, không đồng thời cộng kho đi/kho đích. |
| Reservation / allocation | Reservation giữ stock cụ thể; allocation liên kết nhu cầu với nguồn, có thể là PO/transfer chưa về. Không coi inbound dự kiến là hàng đang khả dụng. |
| TO | Task nội kho: put-away, picking, relocate, quarantine, unpick. Không phải một cấp Owner approval hoặc lệnh liên kho mới. |
| PGI / POD / PAY-CFM | PGI = thực xuất; POD = khách thực nhận có ảnh; PAY-CFM = Sales xác nhận đủ tiền ngoài sau DELIVERED. Ba mốc độc lập. |
| CR / FD / SR | CR: khách đã nhận rồi trả; FD: đã PGI nhưng chưa POD, hàng giao thất bại thực quay về; SR: trả NCC theo thỏa thuận Accountant xác minh. |
| Snapshot / hold | Snapshot kiểm kê bất biến; hold chặn cấp hàng nhưng không thay quantity/quality/location. |
| Version / operation | Version bảo vệ dữ liệu hiện hành; operation/idempotency key nhận dạng một lần thực hiện, giữ nguyên khi retry. |

| Role lưu BE | Vai trò và giới hạn |
|---|---|
| OWNER | Duyệt RR/TR, xử lý lỗi tại chỗ ngoài freeze, CR ngoại lệ đủ điều kiện, lập/duyệt/chốt kiểm kê. Không duyệt CR thường hoặc SR. |
| SALES | Sao SO, quản lý WIR/OD, quyết định ca CR thường sau Warehouse kiểm, xác nhận đủ tiền ngoài. Không kiểm chất lượng thay Warehouse hay post tồn. |
| WAREHOUSE | Thực hiện vật lý, GR/PGI/TD/MWTR/put-away/picking/kiểm kê/GR-CR/GR-FD và POD tại kho được giao. |
| ACCOUNTANT | PO sau RR duyệt; xác minh thỏa thuận/ACK/đối chiếu/đóng SR; xác minh tham chiếu ngoài. Không post tồn hoặc thay Sales xác nhận UC-130. |
| ADMIN | Quản trị tài khoản/role/operation/kho; không tự có quyền kinh doanh hoặc sửa audit. |

Kiểm quyền = active user + role + operation/sub-operation + warehouse/record/evidence scope + state/version + danh tính thực. Quyền View không suy ra mutate; URL trực tiếp/export/download áp cùng scope. Owner/Accountant hỗ trợ kiểm thực tế không kế thừa quyền GR. Mỗi thao tác lưu actual userId từ session.

Mỗi user có đúng một role; người duyệt Owner khác người đề xuất kể cả sau khi đổi role; người nhận điều chuyển khác dispatcher. Ngoại lệ duy nhất đã chọn C2: Sales được STANDARD_ACCEPTANCE cho chính CR thường mình lập, sau Warehouse inspection. Không dùng quy tắc cấm tự duyệt để vô hiệu C2, cũng không mở C2 sang Owner EXCEPTION_APPROVAL.

Master data: UC-19 Owner; UC-26 Owner/Warehouse create, UC-27 chỉ Owner update; UC-30/31 Accountant create/update, UC-32 chỉ Owner activate/deactivate; UC-35 Sales; UC-40 Owner. UC-113 giới hạn theo nhóm báo cáo, không chỉ một cờ report:read.

## 3. Bất biến cần bảo vệ

### 3.1 Đơn vị, số lượng và tính khả dụng

Gạch dùng PIECE làm base theo thiết kế; model UOM vẫn mở rộng theo Product, không hardcode mọi SKU có cùng hệ số. Lưu `enteredQty`/`enteredUnit` + `conversionId`/version + `conversionSnapshot` + `qtyBase` trên dòng. Quy đổi BOX/m² bằng thông số đã xác minh; `qtyBase` (đơn vị gốc) là số chuẩn. Đơn vị nguyên (`isCarton = true` hoặc đơn vị gốc khi `product.wholeBaseUnits = true`) bắt buộc nhập số nguyên ở RR, bước duyệt và PO. Đơn vị diện tích (`uom.areaMm2 != null`) cho phép nhập số lẻ: tính `qtyBase = ceil(round6(enteredQty × hệ số))` rồi **ghi đè** `enteredQty = round6(qtyBase ÷ hệ số)` và kiểm tra quy đổi ngược khớp `qtyBase`; không dùng nút/nhãn "Làm tròn lên". Không dùng calibre để suy hệ số m². Không tính lại chứng từ cũ khi thay quy cách.

Quantity trao đổi API dùng **decimal string**; BE dùng Decimal128 và decimal.js. Quantity NUMERIC(20,6), factor NUMERIC(24,12) theo model. Không tính nghiệp vụ bằng parseFloat/JS float rồi làm tròn tùy ý. Lượng duyệt RR chỉ dùng `approvedQtyBase` (không dùng `approvedEnteredQty`); muốn hiển thị theo đơn vị của dòng thì tính `round6(approvedQtyBase ÷ hệ số)`. Tiền tệ hiển thị thống nhất theo dạng `150.000 VNĐ`, số thập phân dùng dấu phẩy theo `vi-VN` và số lượng luôn kèm đơn vị tính.

Available chỉ gồm STORE/GOOD, lot VERIFIED, product/warehouse/location active, location STORAGE allocatable, không freeze/hold, trừ ACTIVE reservation một lần. Model DefectHold hiện chọn chặn bảo thủ **toàn balance có ACTIVE hold**; không tự triển khai “balance - holdQty - reserved” nếu chưa có giao dịch tách phần hợp lệ. Picking/relocation phải mang reservation theo hàng; staging không sinh cung tự do mới.

Ví dụ minh họa (không phải dữ liệu SKU thực): 4 viên/thùng, 0,36 m²/viên → 3 thùng + 2 viên = 14 viên = 5,04 m².

### 3.2 Mốc post và ledger

| Sự kiện | Hiệu ứng |
|---|---|
| RR/PO/SO/WIR/OD/draft GI/draft TD/approval/inspection | Không tăng giảm tổng; reservation có thể giảm availability ở command được phép. |
| GR-P | Tăng đúng phần nhận sở hữu theo quality/location; custody tách riêng. Không GR0. |
| Put-away/picking/relocation/unpick/RECLASS | Nguồn -q, đích +q cùng owner/lot; RECLASS đổi quality có kiểm soát; tổng bảo toàn. |
| TD rồi MWTR | TD: nguồn -q/transit +q; MWTR: transit -q/đích +q. Không post GI/GR-P thêm cho cùng lượng. |
| PGI/GI-SR/SCRAP | Giảm đúng lượng thực bàn giao/hủy một lần, đúng owner và nguồn. |
| GR-CR | Nhận sở hữu phần được chấp nhận; chuyển đúng custody, không đếm physical arrival hai lần; không tự tái mở nhu cầu. |
| GR-FD | Tăng đúng thực về theo quality và tái mở nguồn ròng SO/WIR/OD trong cùng commit. |
| POD/PAY-CFM/ACK/closure/print/email/EXT-REF | Không post tồn; ACK/đóng trả NCC không trừ lần nữa. |

Cuối kỳ = đầu kỳ + SUM(ledger delta) trên cùng dimension/cutoff, kể cả OPENING. Không sửa balance trực tiếp để khớp đếm. Chứng từ POSTED/ledger/approval/snapshot/count attempt giữ lịch sử; dùng reversal/correction liên kết hợp lệ, kiểm downstream trước đảo. Không PATCH status chung để đi tắt nghiệp vụ.

### 3.3 Chuỗi SO/WIR/OD, A1 và hoàn thành

```text
Nguồn ngoài verified → SO → WIR (header và line đúng SO) → OD theo một kho
→ GI-S DRAFT trước picking → confirm TO thực soạn → PGI khi bàn giao
→ POD ảnh cùng phiếu → DELIVERED → Sales PAY-CFM → COMPLETED.
```

Một external order/line chỉ được sao một lần vào SO. Một SO nhiều WIR; WIR nhiều OD; một OD có nhiều GI cho các lần bàn giao hợp lệ. Release key của WIR ổn định; không nhân SO/WIR để giao lại.

- Theo từng SO line: tổng cam kết WIR còn hiệu lực (bao gồm thực hiện ròng và phần chưa làm) ≤ ordered - cancelled hợp lệ.
- Theo từng WIR line: tổng cam kết OD còn hiệu lực ≤ WIR allowance. Không cộng cả cha WIR và con OD thành hai nhu cầu.
- Net fulfilment = valid unreversed PGI - valid posted GR-FD. Trần thực hiện OD/WIR dùng lượng ròng; luôn giữ gross ledger.
- Theo **cùng GI-S line**: effective POD + posted GR-FD + OPEN FD claim ≤ valid PGI.
- Theo nguồn khách đã nhận: posted GR-CR + OPEN CR claim ≤ lượng POD đủ điều kiện; lịch sử ngoài chỉ thay POD khi đã được Accountant xác minh.
- Claim chuyển CONSUMED khi post receipt; không cộng CONSUMED và receipt cùng lượng. Claim FD chưa post không tăng tồn và không tái mở nhu cầu.
- GR-FD post + consume claim + demandReopening + net progress/version SO/WIR/OD phải cùng transaction. OD thay thế dùng OdCommitmentTransfer với lượng nguồn/đích/version, không tính lại thành demand thứ hai.
- Sales chỉ hủy phần chưa thực hiện hoặc GR-FD đã về chưa giao lại, sau xử lý task/reservation. Không hủy lượng đang ngoài kho chưa giải quyết.
- DELIVERED cần giao đủ từng dòng nghĩa vụ active và tổng nghĩa vụ >0, có ảnh POD hợp lệ. Giao một phần = PARTIALLY_DELIVERED. Hủy hết lúc giao0 = CANCELLED.
- COMPLETED chỉ sau DELIVERED hiện tại và Sales xác nhận fullPaymentReceived=true, có receipt reference **hoặc** evidence **hoặc** nonempty note. Trả trước/chưa đủ/không rõ tiền không hoàn thành sớm.
- POD/PAY-CFM DRAFT → CONFIRMED; ghi nhầm → VOIDED có lý do, giữ lịch sử, tính lại SO/version; PAY-CFM version cũ không hoàn thành SO đã đổi. CR thường giữ POD/PAY-CFM gốc.

Ví dụ A1: SO10 → PGI10/POD0 → GR-FD10 → PGI mới10/POD mới10: gross xuất20, nhận quay về10, thực hiện ròng10. PGI10/POD7 chỉ FD tối đa3; phần đã POD phải CR riêng.

### 3.4 C2 / D6: ca CR thường và ngoại lệ

CR từ lượng khách đã nhận, không chỉ từ “đã xuất kho”. Warehouse giữ customer custody rồi kiểm thực tế packaging/use/installation/damage cause/deadline/source; lưu assessment append-only theo dòng/version.

- Installed/customer-damaged/verified overdue = INELIGIBLE, Owner không override.
- Điều kiện/thời hạn chưa biết = PENDING; không tự gán còn hạn hoặc deadline30. Deadline đã xác minh phải có deadlineReference.
- CASE_REVIEW là đủ thông tin để xét, **chưa phải accepted**.
- Thường: source/lượng xác minh, GOOD/UNUSED, điều khoản/thời hạn có căn cứ, không tranh chấp/deviation → Sales STANDARD_ACCEPTANCE sau inspection, có thể cùng creator.
- Ngoại lệ đủ điều kiện như lỗi NCC/tranh chấp/thỏa thuận lệch nhưng không thuộc D6 cấm → Owner EXCEPTION_APPROVAL, khác người đề xuất.
- Đổi case kind/inspection/assessment/qty/version cần quyết định mới đúng quyền. GR-CR chỉ nhận phần được quyết định hợp lệ; GOOD chờ put-away, defects vào quarantine, rejected giữ custody đến handback thực.
- FD chưa khách nhận không dùng D6, CR thương mại, customer custody hoặc Owner approval; chỉ GI-S hợp lệ/failure evidence/actual inspection/cap.

### 3.5 B1: kiểm kê khóa phạm vi

Owner PLANNED chưa chụp snapshot/khóa. Warehouse activation kiểm task dở/overlap, chụp immutable snapshot và freeze nguyên tử. Mọi posting quantity/quality/location/ownership/correction trong phạm vi phải cùng scope guard; không backdate để lách khóa. Ngoài phạm vi tiếp tục được làm.

Blank count = chưa đếm; count0 phải có attempt thật. Recount append attempt, không ghi đè. Found stock thêm row found_after_cutoff với book0 trong scope; không sửa snapshot gốc. Tách tổng quantity khỏi quality/location variance.

Phát hiện lỗi dưới freeze ghi DefectHold/evidence ngay, chặn availability nhưng không đổi balance/quality/location. Đủ căn cứ có thể giải trình/lập plan trực tiếp; thiếu căn cứ hoặc chọn recount thì Start Recount → Enter Recount → compare lại, không bắt buộc mọi lệch phải recount.

Warehouse lập ST_RESOLUTION theo current count/plan version, tách DELTA khác0 khỏi RECLASS/RELOCATE bảo toàn tổng. Owner UC-104 duyệt; Warehouse xác nhận actual execution/evidence theo plan đã duyệt; Owner UC-105 post một closure batch. Đổi plan sau duyệt phải review lại, không tận dụng approval cũ.

Book50GOOD/count48GOOD+2broken → RECLASS2, tổng50, không shortage-2 hoặc ADJ0. Count46GOOD+2broken → delta-2 + RECLASS2, tổng48, không shortage-4 rồi hủy thêm2.

Chỉ unlock/resolve hold khi toàn bộ task/line/variance đã xử lý và batch commit thành công. Lỗi rollback giữ freeze; unknown commit tra key trước retry. No-variance closure chỉ khi không lệch quantity/quality/location và không open hold/task. Quality-only vẫn UC-104/105 và RECLASS, không tạo ADJ=0. Không UC-78 ordinary posting xuyên freeze. Không trộn với phương án đếm nhưng vẫn cho giao dịch đồng thời.

### 3.6 BF-08 và điều kiện đóng toàn phần

SR: Warehouse đề xuất đúng nguồn, block defects/reserve GOOD → Accountant xác minh agreement source/qty/version/evidence → Warehouse GI-SR/custody release thực tế → Accountant ACK/reconcile → Accountant UC-92 đóng phần kho. Không Owner dispatch/variance/closure, không lấy BF-02 approval lịch sử làm gate.

ACK khác agreement trước xuất; ACK không sửa GI đã post. Dispute/missing/refused còn mở; hàng trả về chỉ tăng bằng actual receipt/inspection. Invoice/Credit Note UC-122 theo type/number/date/source line/reconciledQty/evidence/status; NOT_RECORDED/PENDING_EXTERNAL/RECORDED_EXTERNAL độc lập hoàn tất kho. Tiền/thỏa thuận thay hàng không tạo stock.

TR chỉ đóng khi nhu cầu chưa xuất đã fulfil/hủy hợp lệ, toàn dispatched quantity được giải trình, transit/variance hết và TO xác nhận hoặc hủy phần chưa thực hiện có truy vết. TR100/TD60 nhận đủ60 vẫn còn unissued40, không tự đóng. TD100/MWTR95GOOD+3DAMAGED → đích98 và transit2, không nhận95 rồi coi thiếu5.

### 3.7 Catalogue BR-01–33 để đối chiếu khi sửa UC

Trích bảng hiện hành ở quy trình VI mục 8.1; phần giải thích triển khai nằm ở mục 3.1–3.6 và thẻ UC. DR/GB chỉ là alias lịch sử.

| BR | Quy tắc chuẩn | Truy vết |
|---|---|---|
| BR-01 | Lot identity phải phân biệt product/lot/tone/calibre; không gộp hàng khác tone để đủ lượng. | DR-01, UC-19/26/37/43/67/68/84 |
| BR-02 | Quy đổi theo sản phẩm và phiên bản đóng gói; chốt hệ số ở dòng chứng từ. Viên (`qtyBase`) là số chuẩn; đơn vị nguyên (thùng hoặc đơn vị gốc khi `wholeBaseUnits = true`) phải nhập số nguyên ở RR/duyệt/PO. Đơn vị diện tích (`areaMm2 != null`) làm tròn lên viên nguyên và ghi đè `enteredQty = round6(qtyBase ÷ hệ số)` vào ô nhập, chứng từ và tính tiền. Dùng diện tích theo quy cách sản phẩm; calibre là thuộc tính tương thích, không tự thay hệ số m². | DR-02, GB-03 |
| BR-03 | Sau lưu SO/chốt kiểm kê, hệ thống đánh giá nguồn và hỏi/cảnh báo nếu còn thiếu. User mở form điền sẵn; chỉ Lưu nháp/Gửi duyệt hợp lệ mới ghi RR có source/snapshot/lý do. Owner khác người gửi duyệt; không tự tạo PO. | UC-03/06/19/59/60/105/117 |
| BR-04 | Không tính trùng nhu cầu đã có PO/điều chuyển/phân bổ; lượng dự kiến về chưa phải khả dụng hiện tại. | BF-01/04/06 |
| BR-05 | Cấm tự duyệt RR/TR, ngoại lệ CR, hủy/đổi phẩm cấp và phương án kiểm kê theo userId. Sales được chấp nhận CR thông thường mình lập sau Warehouse kiểm, theo C2; không tự duyệt ngoại lệ hoặc cấp quyền Owner. BF-08 không có approval Owner. | UC-06/54/77/82/104 |
| BR-06 | Receipt/issue/return/adjustment chỉ post một lần, nguyên tử cùng ledger và balance. Không âm tồn khả dụng; retry trả lại kết quả cũ. | DR-09/10/13, GB-09/10/13 |
| BR-07 | Nhận hàng phân tách thực giao, nhận vào tồn, giữ hộ, từ chối; chưa kiểm hoặc chưa sẵn sàng vị trí thì không khả dụng. | DR-04, GB-04, UC-37/46/86 |
| BR-08 | PO nhận nhiều đợt. Phần đã ghi nhận bất biến. Khi tạo hoặc sửa nháp PO, Kế toán được chọn đơn vị đặt; đơn vị nguyên (thùng, viên) chỉ nhập số nguyên, đơn vị diện tích ghi đè số thực tế theo viên đã làm tròn và tính thành tiền = đơn giá × `enteredQty` đã ghi đè. Chỉ được vượt lượng duyệt (`approvedQtyBase`) với đơn vị bao bì (`isCarton`): số thùng nguyên nhỏ nhất đủ phủ phần duyệt còn lại. Đơn vị gốc hoặc m² phải có `qtyBase` ≤ phần duyệt còn lại. Chốt thiếu có lý do. | DR-03, GB-05, UC-09/16/37 |
| BR-09 | Chuyển vị trí cùng kho không đổi tổng, lot, chất lượng; không cần Owner duyệt. Bảo toàn liên kết giữ hàng. | DR-06, GB-06, UC-49/50 |
| BR-10 | TR duyệt → TD nháp trước Picking → xác nhận thực hiện → post TD/HO khi bàn giao → MWTR → xác nhận TO put-away. Không thêm Owner duyệt TO hoặc GI thứ hai cho cùng TD. | UC-54/55/120 |
| BR-11 | Tổng TD đã post không vượt TR được duyệt sau hủy. Đã xuất = nhận hợp lệ + transit/chưa giải quyết + kết quả khác có chứng từ. TR chỉ đóng khi yêu cầu hết phần còn phải làm, mọi lượng xuất đã đối chiếu và TO liên quan đã xử lý; khớp một đợt chưa đủ. | UC-55/56/120 |
| BR-12 | Người kho nhận xác nhận độc lập người xuất theo phương án nhân sự đã chốt; không một confirm cập nhật cả hai đầu. | UC-55/120, permissions |
| BR-13 | Chọn nguồn theo tương thích lot/tone/calibre trước, FIFO trong tập hợp đó sau. Ghi lý do/chấp thuận khi ngoại lệ; không dùng LIFO làm mặc định nếu chưa khảo sát. | UC-67/68/117 |
| BR-14 | SO/WIR/GI nháp không đổi tồn; TO Picking chỉ đổi vị trí; PGI giảm thực bàn giao một lần. GR-FD tăng lượng thực nhận và tái mở ròng đúng nguồn; POD/PAY-CFM không đổi tồn. Không sửa ledger để giấu giao lại. | UC-59/124/68/71/86/129/130 |
| BR-15 | Thiếu/hỏng khi soạn phải chặn lượng ảnh hưởng, ghi bằng chứng, phân bổ lại hoặc chờ; không tự chỉnh balance. | BF-02/05/06 |
| BR-16 | CR thông thường lấy trần khách đã nhận (POD/nguồn lịch sử xác minh) trừ lượng trả/đang giữ chỗ; FD dùng phần PGI chưa POD, chưa GR-FD hoặc giữ chỗ FD. Kiểm trần nguyên tử chung nguồn; một lượng không thuộc cả hai nhánh. | UC-81/84/86/122/129 |
| BR-17 | Sales chấp nhận/từ chối CR thông thường sau Warehouse kiểm, có thể là người lập; Owner chỉ duyệt ngoại lệ đủ điều kiện. Warehouse post GR-CR theo quyết định đúng loại/version. FD không cần chấp nhận thương mại hoặc Owner approval. | UC-81–86 |
| BR-18 | CR phân từng lượng: đạt/cách ly/custody-từ chối; giữ POD/GI/hóa đơn gốc. FD theo GI và bằng chứng thất bại, không ghi custody khách, không tự hoàn tiền; chỉ post GR-FD một lần và mở lại ròng cùng commit. | UC-86/122/124 |
| BR-19 | Chặn lượng lỗi ngay; ngoài kiểm kê hủy/đổi phẩm cấp/giải phóng cần Owner. B1 giữ hold đến batch UC-105. Trả NCC theo BF-08 không Owner approval, chỉ GI-SR giảm tồn; không giảm tại BF-02 rồi giảm lại. | UC-75/77/78/91/105 |
| BR-20 | Trả NCC cần thỏa thuận đúng nguồn/lượng do Accountant xác minh, Warehouse xác nhận thực xuất; không Owner approval. Accountant đối chiếu/đóng UC-92 khi mọi lượng có kết quả; tài chính UC-122 độc lập. Custody không giảm owned. | UC-91/UC-92/UC-122 |
| BR-21 | Snapshot bất biến tại kích hoạt; xuất danh sách kiểm kê; lưu thời gian và phạm vi. Không lấy tồn hiện tại để thay số snapshot. | DR-08, GB-08, UC-96/121 |
| BR-22 | Khóa giao dịch thường trong kiểm kê; defect hold/evidence không đổi balance được ghi ngay. B1 chỉ batch chốt đã duyệt post delta/RECLASS/vị trí; giữ khóa/hold đến hoàn tất. Chưa đếm khác 0; lưu recount. | UC-96/98/104/105 |
| BR-23 | Chênh đủ căn cứ có thể lập phương án trực tiếp hoặc recount nếu chưa rõ. Warehouse đề xuất, Owner duyệt/post đúng version. Batch delta thực tế + RECLASS bảo toàn tổng không ghi giảm hai lần; quality-only không ADJ=0. | UC-98/102/104/105 |
| BR-24 | Chứng từ đã post không sửa/xóa để xóa dấu vết. Sai sót cần đảo/điều chỉnh liên kết có thẩm quyền. Master inactive giữ nguyên lịch sử. | DR-14, GB-02/13, UC-109/114–116 |
| BR-25 | Outbox sau commit sinh Notification đúng recipient/scope; đọc không đóng cảnh báo, mở tính lại; retry không post tồn hoặc tự tạo RR. | UC-03/59/60/105/117 |
| BR-26 | Không suy ra tình trạng đã giao khách (DELIVERED) chỉ từ PGI/bàn giao cho nhà vận chuyển, và không suy ra hoàn thành đơn bán (COMPLETED) chỉ từ đã giao hàng; không suy ra hoàn tiền từ phiếu nhập trả; không suy ra tăng tồn từ NCC đồng ý đổi hàng. | BF-06/07/08, UC-71/129/130 |
| BR-27 | Chỉ các vai trò được phép xem chứng cứ mới lấy được tệp; URL không mặc định công khai. | API-02 lưu chứng cứ, GB-NEW-02 |
| BR-28 | Có source system, source document/line, version và correlation ID để chống nhập/ghi nhận trùng giữa WMS và hồ sơ MISA trên SO, WIR, OD, GI-S, `CR` và `EXT-REF`. | UC-59/124/64/71/81/122 |
| BR-29 | CR: nguyên thùng/viên chưa dùng xét từng ca; không nhận đã thi công/hỏng do khách/quá hạn xác minh, chưa rõ thì chờ. C2 Sales quyết định ca đạt thông thường; Owner chỉ ngoại lệ đủ căn cứ, không vượt điều cấm. D6 không áp cho FD chưa khách nhận. | BF-07, UC-81–86 |
| BR-30 | Bao bì rách/thùng mở không tự đồng nghĩa gạch hỏng. Ghi số viên thực tế; phân loại chất lượng sau kiểm tra. Hệ số thùng/viên/m² theo sản phẩm và phiên bản, không suy từ calibre. | D7, BF-01/05/06/07, UC-19/37/68/84/96 |
| BR-31 | SO nguồn xác minh, WIR/OD liên kết dòng; cam kết không vượt SO sau hủy. Trần thực hiện dùng PGI hợp lệ trừ GR-FD đã post; giao lại dùng phần tái mở trên SO/WIR cũ, không cộng OD thay thế thành nhu cầu mới. | UC-57–60/64/71/86/124 |
| BR-32 | POD cần GI-S POSTED, người/thời điểm/lượng/ảnh. POD hiệu lực + GR-FD đã post + FD giữ chỗ ≤ PGI hợp lệ mỗi dòng. Chỉ DELIVERED nếu phần active > 0 đã giao đủ; hủy toàn bộ giao 0 → CANCELLED. | UC-71/86/129 |
| BR-33 | Chỉ Sales xác nhận nhận đủ tiền ngoài hệ thống sau DELIVERED để chuyển SO sang COMPLETED. Chưa đủ tiền hoặc trả trước khi chưa giao đủ không làm hoàn thành đơn. POD/PAY-CFM không đổi tồn; đính chính phải giữ lịch sử và tính lại tiến độ đơn. | BF-06, UC-60/129/130/122 |

### 3.6 Bổ sung hàng và Notification — quyết định 3.3.0 (27/10/2026)

Nguồn quyết định đã được người dùng yêu cầu áp dụng: [đề xuất 1.4.0](../be/git_doc/docs/03_thiet_ke/De_xuat_bo_sung_hang_theo_nguon_2026-10-27.md). Các quy tắc mới thay phần thiếu nguồn SO trực tiếp/thông báo của baseline 3.1.0; giữ 8 BF, 5 role, 130 UC active. Model/seed đã hỗ trợ cấu trúc mới; chưa có route/consumer/UI thật cho luồng này.

- Sau lưu SO hoặc chốt kiểm kê đã commit/unlock, tính coverage và cảnh báo. Thiếu bán dùng SO line đã lưu, WIR chỉ tùy chọn; kiểm stock các kho/PO đúng product/tone/calibre và hạn, chưa dành cho nhu cầu khác. Resolve allocation WIR về cùng SO line, không đếm hai lần.
- User bấm Tạo yêu cầu để mở form điền sẵn; được chỉnh lượng/ngày/lý do, thêm dòng có nguồn hoặc lý do riêng, rồi Lưu nháp/Gửi duyệt. Mở/hủy form hoặc Để sau chưa tạo RR. Owner chốt chỉ kích hoạt đánh giá; Sales/Warehouse tạo/gửi, Owner khác người gửi duyệt.
- ProductWarehousePolicy có targetQty >= minimumQty >=0, target mặc định minimum, version và updatedBy. Tồn thấp là available < minimum, xét toàn sản phẩm/kho gồm0; scope còn freeze phải hoãn. Trừ pending RR/cung đúng một lần; tách dự trữ khỏi thiếu bán.
- REPLENISHMENT header có creationKey, submittedBy/submittedAt theo cặp; creationKey unique theo createdBy, payloadHash ở BusinessOperation. Dòng REPLENISHMENT có triggerType, SO-line/version hoặc stocktake/version/policy/version, evaluationKey/evaluatedAt, coverage snapshots, suggestedQty, reasonNote; chỉnh lượng phải có quantityAdjustmentReason. Số vượt thiếu bán tách lý do khác.
- DocumentLink/LineLink dùng REPLENISHES_SALES_ORDER, REPLENISHES_DEMAND, RELATED_ISSUE_REQUEST, STOCKTAKE_REPLENISHMENT, REPLENISHMENT_PURCHASE. ReplenishmentPlanningGuard unique kho/sản phẩm lưu version; mọi command tác động coverage cần conditional-write protocol chung, schema đơn lẻ chưa chống race.
- Outbox STOCKTAKE_CLOSED/SALES_ORDER_SAVED lưu documentVersion cùng transaction nguồn; consumer sau commit đánh giá và lưu Notification, không tạo RR. Notification có recipient/type/title/message/warehouse/sourceDocumentId/sourceDocumentVersion/eventKey/evaluatedAt/readAt/dedupKey; retry không tạo trùng hay reset readAt. Warehouse active đúng kho nhận thông báo tổng hợp; SO chỉ báo người có quyền nguồn.
- List, unread count và mở nguồn đều kiểm recipient + quyền nguồn/kho hiện hành. Đã đọc không phải đã giải quyết thiếu hàng; khi mở cảnh báo/tạo RR tính lại dữ liệu. Để sau không tạo pending coverage/ẩn cảnh báo. MVP không có StockAlert; chưa hỗ trợ assignment/snooze/dismissal lifecycle.
- Contract [TK]: POST /api/replenishments/evaluate, POST /api/replenishments, GET /api/notifications, GET /api/notifications/unread-count, POST /api/notifications/:id/read. Envelope theo data hiện có, ObjectId/decimal strings/UTC ISO. Quyền evaluate + notification:read/mark_read chỉ OWNER/WAREHOUSE/SALES theo scope; Owner không được create RR chỉ vì có evaluate, ADMIN không bypass.
- Seed có40 collections/35 document kinds/19 line kinds; có RR lưu từ form kiểm kê, RR SO chưa WIR có thêm dòng dự trữ riêng, SO chưa có nguồn đúng tone chưa tạo RR và hai recipient readAt độc lập. DB đã có dữ liệu không bị seed lại; SQL tham chiếu84 bảng/2 view.


**Form tạo RR thống nhất (đề xuất 1.4.0 được chấp thuận, baseline 3.3.0):** Người dùng chọn dòng cảnh báo và bấm Tạo yêu cầu, hoặc mở từ menu rồi chọn nguồn/nhu cầu khác. Form điền sẵn sản phẩm, kho, lượng gợi ý, lý do và refs có căn cứ. Sửa lượng/ngày cần/lý do; dòng nguồn giữ sản phẩm/kho/refs. Đổi ngữ cảnh phải chọn lại và tính lại. Một RR một kho/ngày cần; khác nhóm tạo phiếu riêng sau review.

- Mở/hủy form hoặc chọn Để sau không lưu RR, links hay pending coverage. Lưu nháp mới ghi DRAFT; Gửi duyệt kiểm dữ liệu rồi ghi SUBMITTED theo quyền. Nháp đã lưu được cập nhật cùng ID/version. Owner khác người gửi duyệt; Accountant lập PO sau duyệt.
- Sau lưu SO thành công, xét các kho, nguồn về đúng hạn/tương thích và RR đã có. Còn thiếu thì hỏi “Đơn đã lưu; còn thiếu lượng chưa có nguồn phù hợp đúng hạn. Bạn có muốn tạo yêu cầu bổ sung?” Người dùng chọn dòng rồi mở form. Áp dụng cho cả không có nguồn và chỉ đủ một phần; đủ RR/nguồn thì dẫn tới phương án đang có. Có phương án kho khác chưa chọn phải hiển thị trước, không kết luận không có nguồn.
- Đánh giá lỗi/chậm hiển thị chưa kiểm tra được/đang kiểm tra, không coi nguồn bằng0 hoặc làm SO lưu thất bại. Hộp thoại theo lần lưu có thay đổi nhu cầu; refresh/retry/sửa ghi chú không liên quan không tự lặp. Cảnh báo và nút tạo vẫn có trên chi tiết SO.
- Được thêm sản phẩm ngoài cảnh báo. Dòng thêm chọn nguồn đúng của chính nó hoặc MANUAL_OTHER kèm lý do; sản phẩm ngoài SO không gắn giả vào SO line ban đầu. Cùng sản phẩm khác nguồn/lý do có thể tách dòng; trùng đúng cùng nguồn cần gộp/sửa.
- Khi lưu/gửi, BE kiểm lại source/version/coverage và trả số cũ–mới nếu thay đổi. Giữ nội dung người dùng nhập; chỉ lưu sau khi xác nhận dữ liệu hợp lệ. Nguồn hủy/hết quyền/hết nhu cầu phải sửa/xóa dòng; không âm thầm thay lượng hoặc đổi loại lý do. Phần vượt thiếu bán phải tách nhu cầu khác.
- Contract tạo dùng action SAVE_DRAFT/SUBMIT, creationKey, kho/ngày/lý do và source từng dòng; không có trường phân loại cách tạo. Quyền, Notification/readAt, guard và payloadHash giữ nguyên mục đích; mở form/đọc thông báo không ghi tồn. Ngày cần sau kiểm kê không có căn cứ thì để người dùng chọn.


## 4. Trạng thái và lỗi dùng chung

| Đối tượng | Chuyển trạng thái chuẩn |
|---|---|
| RR/TR/ADJ proposal | DRAFT → SUBMITTED → APPROVED/REJECTED/REVISION_REQUIRED, đúng version. |
| CR | Cùng các trạng thái proposal nhưng APPROVED bắt buộc decision kind/role/version/inspection đúng; không chỉ boolean approved. |
| SO | DRAFT → OPEN → IN_PROGRESS/PARTIALLY_DELIVERED → DELIVERED → COMPLETED; CANCELLED theo lượng; GR-FD tính lại và tăng version. |
| PO/WIR/TR execution | OPEN → PARTIAL → COMPLETED; WIR/OD có thể tái mở đúng GR-FD. |
| GR/TD/MWTR/GI/SCRAP/RECLASS | DRAFT → POSTED; chỉnh sai bằng linked correction/reversal. |
| POD/PAY-CFM | DRAFT → CONFIRMED → VOIDED nếu đính chính; không dùng PARTIALLY_DELIVERED làm POD status. |
| TO | OPEN → PARTIAL → CONFIRMED; cancel unexecuted remainder có lý do. |
| SR | DRAFT → AGREEMENT_PENDING → READY → PARTIAL/COMPLETED. |
| FD | OPEN → INSPECTED → PARTIAL/RECEIVED → CLOSED theo lượng. |
| Stocktake | PLANNED → FROZEN → COUNTED → RECONCILING → APPROVED → POSTED/CLOSED; direct CLOSED chỉ no variance/hold/task. |

Các enum workflow ngoài SO/confirmation còn mở trong schema **không có nghĩa được chuyển tùy ý**. Service kiểm transition và tính header từ line/confirmation còn hiệu lực.

| Nhánh chung | Hành vi phải có |
|---|---|
| EX-01 | Sai role/scope/user independence: từ chối, không lộ record/evidence, không mutate. |
| EX-02 | Version/source race: rollback cả batch, refresh nguồn và review lượng còn lại. |
| EX-03 | Unknown commit: lookup operation; có kết quả trả lại; chưa commit mới retry cùng key/payload; đổi payload conflict. |
| EX-04 | Freeze: chặn ordinary posting/backdate; hold/evidence balance-neutral vẫn được ghi; chỉ approved B1 closure được post có kiểm soát. |
| EX-05 | Thiếu evidence bắt buộc: giữ draft/chặn confirm. Print/email lỗi sau commit: retry output/outbox, không post lại. |

MSG catalogue: 01 empty; 02 field validation/giữ draft; 03 vượt source/transit/available; 04 unauthorized; 05 version conflict; 06 trả kết quả đã commit; 07 notification pending; 08 separation/C2; 09 freeze; 10 lot identity; 11 D6; 12 unverified/duplicate source; 13 agreement/reconciliation SR; 14 key khác payload; 15 missing evidence; 16 GI/photo/POD cap; 17 thiếu điều kiện completion. Đây là mã nghiệp vụ từ Report 3, không khẳng định API hiện trả trường code.

Upload evidence hoàn tất trước transaction xác nhận; ảnh phải thuộc đúng parent/line/POD, đúng quyền, là image thật đã lưu thành công. URL không rỗng chưa đủ. Không gọi storage/SMTP trong DB transaction. Outbox gửi SMTP sau commit, retry độc lập; không hứa exactly-once thư đến khi timeout không rõ kết quả. Không tự thêm job tạo phiên kiểm kê tháng hoặc tự mua hàng.

Contract types mới: `src/features/owner/replenishmentContracts.ts` và `src/features/notifications/types.ts` (public export `index.ts`). Đây là DTO cho API [TK], chưa nối HTTP; các ownerTypes/ownerStore hiện có vẫn là demo local khác định dạng, phải có adapter khi tích hợp.

## 5. Hướng dẫn code FRONTEND theo checkout hiện tại

### 5.1 Stack, cấu trúc và nơi sửa

Snapshot đọc 26/10/2026: FE HEAD 526a4b6, repo NameUi, branch main. React19 + TypeScript strict + Vite8 + React Router7 + Redux Toolkit/RTK Query + Ant Design6 wrapper + Tailwind4; Vitest/RTL/MSW, pnpm-lock.yaml. Version thực xem package.json/lock, không đổi stack trong task UC.

```text
src/main.tsx                         React.StrictMode, app bootstrap
src/app/                            App/MainLayout/AuthLayout, route config, router, store, errorMiddleware, env
src/config/                         branding/colors/theme
src/features/auth/                  LoginPage, authApi
src/features/accounts/              api/accountsApi, list/detail/step, role permissions
src/features/orders/                API/mapping/types và UI đơn demo
src/features/owner/                 phần lớn UI nghiệp vụ hiện có
  screens/<resource>/
    list/                           *ListPage, table/filter, hooks
    detail/                         *DetailPage, cards/tabs/modals, hooks
    step/                           create/picking/multi-step pages
  *Types.ts, *Store.ts               domain demo/localStorage hiện tại
src/features/roles/                 role landing pages
src/shared/ui/                      Antd wrappers
src/shared/components|hooks|lib/    layout dùng chung, hooks, baseApi/authToken/download/format
mocks/handlers.ts                   MSW fixtures
test/setup.ts, test/msw/server.ts   test lifecycle
```

Với resource đã có, mở page/hook/types/store/test của nó rồi sửa đúng thư mục screens/list/detail/step; không tạo màn hình trùng hoặc chuyển toàn owner thành kiến trúc mới trong một UC. Tên feature owner là dấu vết tổ chức UI, **không có nghĩa mọi action thuộc Owner**. Tính năng mới có boundary độc lập có thể tách features/<domain> với api/types/lib/components/index.ts; đây là hướng mở rộng, không phải thư mục đã tồn tại.

Luồng import mong muốn theo README: app → features → shared → config. Feature khác chỉ qua public index.ts; shared không phụ thuộc features. Có legacy exception: router lazy deep-import owner screens; apiClient import @app/env; theme import ThemeMode từ app. Không tạo vòng phụ thuộc mới, không nhân bản exception thành chuẩn. Nội bộ cùng feature có thể import file riêng để tránh vòng barrel.

Aliases giữ đúng tsconfig và vite: @app, @features, @shared, @config, @test. Đường dẫn thực test ở root test/; alias @test trong Vite đang trỏ src/test, khác layout test/setup.ts/test/msw. Khi test resolve sai, đối chiếu và sửa cấu hình trong task liên quan, không tạo thư mục giả để che lệch.

### 5.2 Syntax, component, state và UI

- .tsx cho component.ts cho type/hook/API/pure logic; PascalCase component/page/interface, camelCase biến/hàm, useX cho hooks; screen *Page.tsx, hook use<Resource><Action>, test colocated *.test.tsx/*.test.ts theo repo.
- TypeScript strict/noUnusedLocals/noUnusedParameters/noFallthrough; dùng import type khi chỉ cần type, unknown và narrowing cho lỗi; không any/as ép kiểu để bỏ validation. 2 spaces và semicolon phổ biến; quote theo file hiện tại vì repo trộn single/double, không format lại phần ngoài task.
- Hooks chạy theo rules-of-hooks và dependency thực. Không copy eslint-disable exhaustive-deps/reloadKey của local store vào API mới; không gọi setState để giả load dữ liệu API trong render.
- Page/container/hook điều phối query/mutation; component table/card/modal nhận props/callback; pure calculation/mapping đưa lib hoặc hook, không trộn post tồn vào onClick UI.
- Import controls từ @shared/ui, layout từ @shared/components; icon @ant-design/icons. Antd trực tiếp chỉ ở wrapper/theme tích hợp có lý do; thiếu control thì bổ sung wrapper. Giữ design token config và CSS @theme; Tailwind4 syntax, không thêm design system/CSS framework khác.
- UI tiếng Việt, label diễn đạt đúng create draft/review/execute/post/print; không dùng một nút “Hoàn thành” để cùng PGI/POD/PAY-CFM. Dùng đồng nhất Button/Table/Form/Modal, loading/disabled và lỗi theo field.
- Form quantity giữ decimal string và UOM/version; không copy kiểu boxes:number demo làm hợp đồng tồn thật. Ngày API UTC ISO, hiển thị rõ Asia/Saigon; formatDate hiện chưa chỉ định timeZone, không mặc định máy nào cũng đúng.
- server state bằng RTK Query; local useState cho filter/modal/form draft. Không lưu ledger/status/balance chính thức ở localStorage. Draft không tin cậy phải revalidate trước gửi.
- Hỗ trợ điện thoại, count thùng/viên, mã lô/vị trí đọc được, upload/camera file; không tự suy ra scanner/offline bắt buộc. Form có label, keyboard/focus/error rõ, bảng có stable row id, không dùng index thay ID nguồn.

### 5.3 Tích hợp API và auth

baseApi tại src/shared/lib/apiClient.ts; injectEndpoints như features/accounts/api/accountsApi.ts, cache tags theo id/LIST và invalidate đúng chuỗi bị tác động. Endpoint mới không hardcode host, dùng env.apiUrl. Vite dev3334 proxy /api → localhost3333; BE fallback port trong code là3000 nếu không PORT, nên đồng bộ cấu hình local (không đọc/copy secret).

API đang có prefix **/api**, không phải /api/v1 trong thiết kế. Login POST /auth/login → {success,message,data:{accessToken,user}}, GET /auth/me, POST /auth/refresh đọc HttpOnly refresh_token cookie. POST /auth/logout → {success,message}, xóa refresh_token và cookie claim_access_token kể cả khi access token thiếu/hết hạn. Fetch credentials include và Bearer access token qua baseApi. Accounts dùng /users, /roles. Các endpoint kho mới phải thống nhất với BE trước nối; không tự giả đã tồn tại.

Success envelope thực {success,message,data?,meta?}; users list data={items,total,page,limit}. unwrapResult là helper legacy cho result, không tự áp cho envelope data. DTO camelCase/ObjectId string theo BE; snake_case ordersApi chỉ là demo cũ cần adapter/migration riêng.

Reauth hiện có async-mutex chống refresh song song; login/refresh/logout đi trực tiếp, không chờ mutex hoặc retry401. Chỉ tự refresh request bắt đầu khi có access token và vẫn thuộc cùng session generation. clearSession tăng generation trước xóa token/profile; đăng nhập thành công bắt đầu generation mới, phản hồi phiên cũ không ghi đè phiên mới. Đăng xuất khóa nút, ẩn nội dung bảo vệ, gọi API timeout 5 giây, luôn reset cache và về /login dù mạng/API lỗi. Khi triển khai mutation có tác động, giữ key/payload ổn định qua retry401/timeout. Không tự đổi key sau mạng lỗi, không retry blind POST. Version conflict refresh/review; payload đã đổi sau conflict là lần thực hiện mới, tra kết quả cũ trước.

Session hiện localStorage claim_access_token và tile_erp_user. Role catalogue và roleCode đầu vào dùng UPPERCASE; login/refresh/me/users trả role lowercase thống nhất. roles=[role] và primaryRole=role là alias tương thích FE, chỉ permissions của roleId hiện tại có hiệu lực. Kho phải lấy warehouseIds thật từ session/API, không wh-01 hoặc so tên kho.

**Cảnh báo lệch phải biết trước khi nối production:**

1. useCurrentRole.hasPermission mặc định admin có tất cả quyền, trái baseline Admin chỉ kỹ thuật; không tái sử dụng hành vi này cho business action. Các route allowedRoles và localStorage chỉ bảo vệ UX; BE bắt buộc kiểm thật.
2. Permission keys chuẩn seed BE là resource:action. Hook hiện chấp nhận dấu chấm cũ; code mới dùng catalogue chuẩn, không invent orders.approve/customerReturn.approve chung. Một UC gộp có nhiều quyền và actor khác nhau.
3. apiClient refresh dùng saveSessionProfile để kiểm/normalize role hiện tại; không gán kho demo. Không cấp quyền fallback admin khi dữ liệu lỗi.
4. BE set cookie refresh khi login và xóa cookie khi logout; JWT vẫn stateless, chưa có rotation/reuse detection hoặc thu hồi token đã sao chép phía server. authToken.ts ghi đúng giới hạn này.
5. FE có helper đọc X-CSRF-Token nhưng chưa chứng minh BE cưỡng chế CSRF; header có mặt chưa xác nhận bảo vệ xong.

### 5.4 Nguồn dữ liệu hiện tại và cách thay mock

authApi/accountsApi đã gọi HTTP thật; BE permission lỗi có thể làm users/roles thất bại, nên “đã nối” khác “đã test end-to-end”. features/orders/api/ordersApi dùng queryFn + localStorage, không HTTP. ownerStore, purchaseOrderStore, goodsReceiptStore, receiptDraftStore, issueRequestStore, inventoryStore, movementStore, locationMoveStore, customerReturnStore, defectiveGoodStore là demo state.

Chuyển từng UC: thống nhất DTO/command với BE → thêm typed API → hook lấy query/server state → render loading/empty/error/read-only → mutation.unwrap → invalidate/reload authoritative result → cập nhật MSW/test. Không âm thầm fallback mock khi API lỗi. Mock dùng cho test/demo phải tách rõ với kết quả thật.

Các UI đã có nhưng không là chuẩn nghiệp vụ: SalesPolicyPage/ownerStore có returnDaysWindow30; orders mẫu có tiền cọc/công nợ/giá; sidebar SR còn “Duyệt Trả NCC”, approval modal cũ; mô tả role login còn bán/thu tiền/Owner duyệt SR; useReceiptDetail có comment UC-49 cho split lot sai catalogue. Không đưa các chi tiết đó vào chức năng baseline; sửa phần liên quan khi thực hiện UC, tránh thay cả app ngoài scope.

### 5.5 Map UI hiện có → nghiệp vụ cần hoàn thiện

| SC / UC | Vị trí code hiện tại | Điều agent phải phân biệt |
|---|---|---|
| SC-03/04/05 | owner/screens/products, lots, suppliers | Product/packaging/lot/master, quyền từng operation; không giá bán. |
| SC-06/07 | owner/screens/replenishments, purchase-orders | RR Sales/Warehouse, duyệt Owner, PO Accountant; route RR list hiện hạn chế role chưa đủ catalogue. |
| SC-08 | owner/screens/receipts | Draft/inspection/GR/put-away là bước khác nhau; không stock increase khi lưu draft. |
| SC-09/10/12 | owner/screens/warehouses, inventory, location-moves | Vị trí/available/reservation/custody/transit/TO cùng kho. |
| SC-11 | owner/screens/defective-goods | Hold/B1 khác disposition thường; SR không Owner approval. |
| SC-13 | owner/screens/transfers | TR/TD/MWTR/TO/variance/whole-TR closure, độc lập user nguồn/đích. |
| SC-14/15 | owner/screens/stocktakes, adjustments | Cần snapshot/freeze/count attempts/ST_RESOLUTION/RECLASS, không chỉ local delta boxes. |
| SC-16 | features/orders và /orders hiện là demo | Cần SO nguồn xác minh + status chuẩn; không dùng amount/deposit để complete. |
| SC-17/22/23/29 | owner/screens/issue-requests hiện gộp nhiều bước | UC-124 WIR khác OD/GI/picking. Tách action/contract dù tái dùng shell UI. |
| SC-18 | owner/screens/customer-returns, route /returns | CR và FD hai mode; latest assessment/decision/reopening riêng. |
| SC-19 | owner/screens/supplier-returns | Agreement/dispatch/ACK/closure, bỏ gate Owner trong phần được sửa. |
| SC-20/21 | owner/screens/reports, inventory movements, lots/detail/LotTracePage | Scoped read-only, đối soát stock, không revenue/profit. |
| SC-01/02 | auth, accounts | HTTP thật; roles/permissions/kho phải enforce theo baseline. |
| SC-24/28/30/31 | Chưa thấy dedicated route/screen trong routes.config.ts | Customer reference/EXT-REF/POD/PAY-CFM cần thiết kế màn hình hoặc action trong chuỗi; không tuyên bố đã có. |

Thẻ UC dưới đây ghi “điểm đặt FE” theo resource; đó là vị trí bắt đầu tìm/tạo, không cam kết mọi page/flow đã tồn tại. Route tập trung routes.config.ts, route guard router.tsx; metadata sidebar cùng nguồn. Không cấp nút mutate chỉ vì role được mở trang.

### 5.6 Kiểm chứng khi code

pnpm dev, pnpm typecheck, pnpm lint, pnpm test, pnpm build là scripts thực. Vitest config trong vite.config.ts, không có vitest.config.ts riêng. test/setup dùng MSW onUnhandledRequest:error, resetHandlers và resetMockOrders sau test; thêm reset state module mới nếu cần. Scripts ui:check/ui:cleanup tham chiếu scripts/ đang bị gitignore và không có trong inventory tracked, không hứa chạy được.

Đổi UI/API: kiểm type/lint, test hành vi đúng UC (permission, field validation, empty/error, version conflict, evidence fail, same-key retry, invalidate affected query). Không viết test chỉ bám cấu trúc JSX; test mock không chứng minh transaction BE. Run browser→API→data cho flow có integration trước khi báo hoàn thành. Docs-only không cần chạy build/test ứng dụng.

## 6. Quy tắc Git, commit, pull và bàn giao

**Lệnh người dùng: Do not auto-commit. Không tự commit ở bất kỳ bước nào.** Context này cũng không phải ủy quyền push/merge. FE và BE là hai Git repo riêng, không dùng trạng thái repo tài liệu để suy trạng thái code.

1. Trước sửa: chạy git status --short, xem branch/remote/diff trong đúng repo; giữ nguyên thay đổi người dùng. Không reset --hard, clean -fd, force push hoặc ghi đè file không liên quan.
2. Theo Report 2, main ổn định; team có integration branch nhưng **chưa xác minh tên**, không tự giả định develop. Công việc code trên feature/fix branch có phạm vi UC; nếu cần tạo nhánh dùng codex/uc-<id>-<mo-ta> theo mặc định môi trường. Không tự đổi branch khi người dùng đang làm việc trên đó.
3. Khi nhiệm vụ cần đồng bộ: kiểm working tree, fetch origin rồi so divergence với đúng upstream. Ưu tiên git pull --ff-only cho nhánh sạch có upstream; diverged thì xem lịch sử, không tự merge/rebase thay đổi người dùng. Dirty tree không tự stash/discard. Không cần pull để chỉ viết tài liệu context này.
4. Commit chỉ khi được yêu cầu rõ ràng ở lượt sau. Quy ước đề xuất dựa trên lịch sử feat/fix/refactor/docs/chore/test, ví dụ feat(returns): implement GR-FD source guards (UC-86). Mỗi commit một thay đổi logic, có UC/task; fix liên kết defect nếu có. Không stage toàn bộ repo một cách mù quáng; không commit .env/token/log/build/node_modules.
5. Trước pull request/merge: build/runtime checks và tests phù hợp; review role/scope/UOM/stock/source/evidence/version. API/model/permission thay đổi cần người phụ trách FE/BE cùng review. PR nêu vấn đề, UC/BR, hành vi mới, contract/migration và checks đã chạy + phần chưa kiểm. Một thành viên khác review trước tích hợp theo Report 2.
6. “Pull code” và “pull request” là hai việc riêng. Không tự push, mở/merge PR hoặc commit chỉ vì đã hoàn tất task. Khi được giao tạo PR, chuẩn bị diff và kết quả kiểm chứng cụ thể.
7. Bàn giao chỉ nói phần thực sự đã sửa/đã kiểm. Schema validate hoặc MSW test không chứng minh MongoDB concurrency/transaction hay full end-to-end đã đúng.

Quy tắc indentation/naming/branch chi tiết không có trong Report 2 được ghi là quy ước đề xuất theo code hiện tại, không giả là luật đã được nhóm phê duyệt. Yêu cầu trực tiếp mới của người dùng và AGENTS.md áp dụng luôn ưu tiên.

## 7. Chi tiết triển khai từng UC

Mỗi ID xuất hiện một thẻ, dùng mã UC-01–UC-130 để tìm kiếm. Mô tả quyền lấy từ đặc tả từng UC, không lấy actor association rộng làm quyền mutate. Mã seed là mapping **hiện có**, không chứng minh middleware/API đã chạy; role và scope chuẩn ở dòng quyền nghiệp vụ luôn phải được giữ. UC combined có nhiều operation, không cấp toàn bộ chỉ vì có một mã quyền. Source Report 3 phần II giữ tên tiếng Anh chuẩn để truy vết; logic triển khai được diễn giải tiếng Việt dưới đây.

### UC-01 — View replenishment request list

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-06.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View; Warehouse Staff — Own / assigned scope; Sales Staff — Own / assigned scope.
- **Mã quyền trong seed hiện tại:** `replenishment_request:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Filter ngày tạo/người lập/status/decision, phân trang tùy chọn.
- **Logic/kết quả:** Danh sách mã RR/sản phẩm/lượng/quyết định. UC-01/02: Owner xem RR mọi kho không phụ thuộc warehouseIds; Accountant xem RR trong warehouseIds; Sales/Warehouse chỉ RR createdBy chính mình VÀ kho còn trong warehouseIds. Không thêm giao người phụ trách từng RR. Read-only.
- **Thiết kế FE:** Table/filter/query theo URL; empty không giả lỗi; không auto-submit RR khi mở trang.
- **Điểm đặt FE:** `src/features/owner/screens/replenishments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-01. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-02 — View replenishment request details

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-06.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View; Warehouse Staff — Own / assigned scope; Sales Staff — Own / assigned scope.
- **Mã quyền trong seed hiện tại:** `replenishment_request:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** RR ID đã lưu.
- **Logic/kết quả:** Backend trả nguồn, coverage snapshot đã lưu, reservation ACTIVE/allocation đã lưu, dòng hàng, PO links và versioned approval history; `currentStock` chỉ là available hiện tại theo sản phẩm/kho. Chưa có engine tính current shortage/suggested purchase trong UC-02; không coi inbound là available.
- **Thiết kế FE:** Tách `evaluationSnapshot` có evaluatedAt khỏi `currentStock` có computedAt; nếu hiển thị covered/uncovered lịch sử phải ghi rõ thời điểm, không trình bày là đánh giá thiếu hiện tại. Source links theo quyền.
- **Điểm đặt FE:** `src/features/owner/screens/replenishments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-02. Áp dụng BR chung và EX-01–05 khi liên quan.

**Contract UC-01/02 Backend đã triển khai, FE chưa nối:** [replenishment read API](../be/src/modules/replenishments/README.md). `GET /api/replenishments` → data={items,total,page,limit}, mỗi item có lineCount/linePreview tối đa ba dòng/latestDecision. Filter `page/limit/search/warehouseId/createdBy/status/approvalDecision/createdFrom/createdTo`; ngày YYYY-MM-DD theo Asia/Saigon. `GET /api/replenishments/:id` → header/lines/approvalHistory/reservations/allocations/source links/purchase references. Dùng decimal strings, ObjectId strings, UTC ISO; trạng thái chuẩn uppercase, không map PO links thành PO_CREATED. Ref thiếu/ngoài quyền có `access=UNAVAILABLE`; không tạo link mở hoặc tải evidence từ ref này. Dữ liệu null lịch sử giữ null, approvedQtyBase="0" là quyết định hợp lệ. Không fallback localStorage khi API lỗi.

**Iteration 1 backend contract (UC-01–07, UC-17–32):** BE đã triển khai ngày 30/10/2026, FE chưa nối. Chi tiết request/response/error: [API reference](../be/docs/api/iteration-1/README.md). Command RR: `POST /api/replenishments` (`action=SAVE_DRAFT|SUBMIT`, `creationKey`), `PUT /:id`, `POST /:id/submit`, `POST /:id/review` với `expectedVersion` + `operationKey`; giữ nguyên key khi retry cùng payload, đổi payload sau conflict phải dùng key mới. Đọc thêm `GET /api/replenishments/options?mode=CREATE|FILTER`, `GET /:id/submissions` và `/:id/submissions/:version`. Master: `/api/products`, `/api/products/:id/conversions`, `/api/products/:id/warehouse-policies`, `/api/lots`, `/api/lots/:id/movements`, `/api/suppliers`, `/api/suppliers/:id/history|documents`, `GET /api/purchase-orders`. Dùng đúng ID/permission/status từ API; null không phải zero; snapshot lịch sử thiếu phải hiển thị unavailable và không fallback demo.

Backend UC-01/02 dùng `roleId` đơn hiện tại qua middleware authenticate/checkPermission; Owner xem/lọc RR mọi kho, các role khác theo warehouseIds và phạm vi người tạo tương ứng. Khi nối FE, bộ lọc kho của Owner cần cung cấp đủ kho, không dựa vào warehouseIds. Không cộng hoặc chọn phạm vi từ nhiều role/alias roles của payload. Metadata chứng từ SO/PO/stocktake trong UC-02 vẫn kiểm permission riêng; không suy ra quyền download hoặc quyền thao tác của UC khác.

### Implementation family UC-03 — UC-03, UC-04, UC-05

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.

The new RR form loads warehouse options on entry, searches active products on demand, and adds a line after loading the selected product's units. See the [RR options contract](../be/git_doc/docs/08_api/REPLENISHMENT_COVERAGE.md#sản-phẩm-trên-màn-tạo-mới).
- **UC-03 Create Replenishment Draft** — Warehouse Staff, Sales Staff: Open the common form and save DRAFT with warehouse/date and typed source lines. MANUAL_OTHER requires its own reason without invented source refs.
- **UC-04 Update Replenishment Draft or Returned Request** — Warehouse Staff, Sales Staff: Select saved DRAFT or returned version and edit permitted lines with current source/coverage checks. Preserve IDs and entered fields on conflict.
- **UC-05 Submit Replenishment Request** — Warehouse Staff, Sales Staff: Submit a new or saved valid request atomically as SUBMITTED with actual sender/time and source snapshots. Different Owner reviews in UC-06. Opening or Later persists nothing.

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-06.**
- **Quyền theo Report 3:** Warehouse Staff — Create; Sales Staff — Create.
- **Mã quyền trong seed hiện tại:** `replenishment_request:create`→WAREHOUSE/SALES; `replenishment_request:update`→WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Kho, sản phẩm, need date, UOM/qty, nguồn shortage/threshold/count.
- **Logic/kết quả:** Sales/Warehouse kiểm stock và supply compatible/timely chưa dùng; chỉ submit uncovered demand, không trùng RR. Pending RR không đổi owned/available.
- **Thiết kế FE:** Form cho thấy coverage và remainder, giữ draft khi thiếu dữ liệu; Accountant không có create.
- **Điểm đặt FE:** `src/features/owner/screens/replenishments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Nguồn đã covered không tạo RR trùng; Accountant không tạo.
- **Truy vết:** Report 3 phần II, UC-03; nhánh BF-01-A1. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** Một form điền sẵn từ nguồn; chọn/thêm dòng có căn cứ riêng, Lưu nháp/Gửi duyệt mới tạo RR. Giữ lý do và source refs; recheck phiên bản/coverage, trả dữ liệu mới để review mà giữ form.

### UC-06 — Approve or reject replenishment request

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-06.**
- **Quyền theo Report 3:** Store Owner — Approve / reject / return; not requester.
- **Mã quyền trong seed hiện tại:** `replenishment_request:approve`→OWNER.
- **Đầu vào/điều kiện:** RR pending/current version, decision và từng line/approvedQty/reason.
- **Logic/kết quả:** Owner khác requester approve/reject/return đúng version; reject chặn PO, revision cần review mới. Quyết định không post tồn.
- **Thiết kế FE:** Ba action rõ, reason khi reject/return, review từng lượng; stale refresh trước duyệt lại.
- **Điểm đặt FE:** `src/features/owner/screens/replenishments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Requester đổi sang Owner vẫn không tự duyệt; approval stale chặn PO.
- **Truy vết:** Report 3 phần II, UC-06; nhánh BF-01-A2. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** Review cả source refs, suggestedQty, lượng thực đề nghị và giải trình; Owner khác submittedBy/requester. Đọc Notification không là approval.

### UC-07 — View purchase order list

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-07.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View; Warehouse Staff — Receiving scope only.
- **Mã quyền trong seed hiện tại:** `purchase_order:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** Filter NCC/ngày/status/outstanding tùy chọn.
- **Logic/kết quả:** List PO theo trách nhiệm; Warehouse chỉ receipt-scope: không giá mua/tài chính/sửa PO.
- **Thiết kế FE:** Tách read-only Warehouse và PO edit Accountant; loading/empty/pagination.
- **Điểm đặt FE:** `src/features/owner/screens/purchase-orders` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-07. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-08 — View purchase order details

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-07.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View; Warehouse Staff — Receiving scope only.
- **Mã quyền trong seed hiện tại:** `purchase_order:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** PO ID.
- **Logic/kết quả:** Ordered/confirmed/received/accepted/outstanding và nhiều receipt/confirmation links; read-only, không UC outstanding riêng.
- **Thiết kế FE:** Timeline partial receiving, quantity columns không gộp confirmed với accepted.
- **Điểm đặt FE:** `src/features/owner/screens/purchase-orders` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-08. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-09 — UC-09, UC-10, UC-11, UC-12, UC-13

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-09 Create Purchase Order** — Accountant: Select approved RR lines with remaining allowance and supplier/warehouse. Save PO without inventory or payment posting.
- **UC-10 Update Unreceived PO Remainder** — Accountant: Select current PO version and unreceived quantities. Changes beyond approved authority require renewed approval and never overwrite receipts.
- **UC-11 Record Supplier Order Confirmation** — Accountant: Record supplier confirmed quantities/dates/evidence against saved PO lines. Preserve earlier confirmations and actual receipts.
- **UC-12 Cancel Unreceived PO Remainder** — Accountant: Cancel only eligible unreceived remainder with reason after resolving linked commitments. Preserve received history. 16/11/2026: one step `POST /purchase-orders/:id/close-remainder`, no Owner approval, evidence optional; screen "Chốt thiếu" on PO detail. Whole-PO cancel `POST /purchase-orders/:id/cancel` for DRAFT or OPEN without arrival/receipt (`cancellable`), frees the RR for a new PO. 23/11/2026: "Mở lại đơn" (`POST /purchase-orders/:id/reopen`, `reopenable`) lets the Accountant reopen a CLOSED PO after a receipt reversal; only the reversed quantity becomes receivable, the short-closed quantity stays closed. Receiving the rest of a short-closed PO ends in CLOSED.
- **UC-13 Close Purchase Order** — Accountant: Reconcile ordered/received/outstanding quantities and external references. Short closure is the Accountant's one-step close-remainder (16/11/2026). Keep unresolved quantities open.

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-07.**
- **Quyền theo Report 3:** Accountant — Perform.
- **Mã quyền trong seed hiện tại:** `purchase_order:create`→ACCOUNTANT; `purchase_order:update`→ACCOUNTANT.
- **Đầu vào/điều kiện:** Approved RR lines còn lượng, NCC/kho, supplier qty/date confirmation.
- **Logic/kết quả** — Kế toán lập PO từ RR đã duyệt (lấy `approvedQtyBase` làm chuẩn, bỏ `approvedEnteredQty`) và chọn đơn vị theo từng dòng khi tạo hoặc sửa nháp. Đơn vị nguyên (thùng, viên) phải nhập số nguyên; đơn vị diện tích tự làm tròn tới viên và ghi đè `enteredQty` thực tế dùng để lưu và tính thành tiền. Chỉ đơn vị bao bì (`isCarton`) được vượt phần duyệt còn lại với số thùng nguyên nhỏ nhất đủ phủ lượng duyệt; đơn vị gốc và m² phải có `qtyBase` ≤ phần duyệt còn lại. PO nhận nhiều đợt, chỉ sửa hoặc hủy phần chưa nhận. Kế toán tự chốt thiếu (16/11/2026). Lệnh PO không thanh toán hoặc ghi tồn.
- **Thiết kế FE:** Editor theo remaining approved qty; confirmation history không overwrite; không nút thu/chuyển tiền.
- **Điểm đặt FE:** `src/features/owner/screens/purchase-orders` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** PO100 nhận60 còn40; không xóa GR đã post khi cancel remainder.
- **Truy vết:** Report 3 phần II, UC-09; nhánh BF-01-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-14 — View goods receipt list

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-08.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `goods_receipt_inspection:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** Filter PO/receipt/date/status.
- **Logic/kết quả:** Danh sách receipt/arrival và processing stage, không coi draft=đã nhập.
- **Thiết kế FE:** Badge draft/inspection/posted, không đổi balance khi list load.
- **Điểm đặt FE:** `src/features/owner/screens/receipts` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-14. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-15 — View goods receipt details

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-08.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `goods_receipt_inspection:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** Receipt ID.
- **Logic/kết quả:** Actual/accepted/pending/defective/rejected và evidence/source; chưa accepted không available.
- **Thiết kế FE:** Chi tiết split quantity/quality/ownership; mở history không trigger completion.
- **Điểm đặt FE:** `src/features/owner/screens/receipts` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-15. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-16 — Create goods receipt from purchase order

- **ACTIVE · FE-01 — Bổ sung, mua và nhận hàng · SC-08.**
- **Quyền theo Report 3:** Warehouse Staff — Perform in assigned warehouse.
- **Mã quyền trong seed hiện tại:** `goods_receipt_inspection:create`→WAREHOUSE.
- **Đầu vào/điều kiện:** PO mở/dòng PO, kho nhận, actual BOX/PIECE/lô/packaging/evidence.
- **Logic/kết quả:** Warehouse ghi arrival/draft riêng từng chuyến, giữ wrong/excess/zero-accepted evidence; chưa increase owned.
- **Thiết kế FE:** Create draft từ PO line còn lượng, actual pieces cho thùng mở, không hoàn tất khi Save.
- **Điểm đặt FE:** `src/features/owner/screens/receipts` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-16; nhánh BF-01-E2. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-17 — View product list

- **ACTIVE · FE-02 — Master data · SC-03.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View; Warehouse Staff — View; Sales Staff — View.
- **Mã quyền trong seed hiện tại:** `product:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Mã/tên/nominal size/status tùy chọn.
- **Logic/kết quả:** List sản phẩm/SKU/category/size/status; không selling price workflow.
- **Thiết kế FE:** Tái dùng products/list; hạn chế field/action theo quyền, query server.
- **Điểm đặt FE:** `src/features/owner/screens/products` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-17. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-18 — View product details

- **ACTIVE · FE-02 — Master data · SC-03.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View; Warehouse Staff — View; Sales Staff — View.
- **Mã quyền trong seed hiện tại:** `product:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Product ID/code.
- **Logic/kết quả:** Thuộc tính gạch và version quy đổi đã lưu; không suy calibre từ nominal size.
- **Thiết kế FE:** Render conversion version/base UOM rõ, inactive history vẫn đọc.
- **Điểm đặt FE:** `src/features/owner/screens/products` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-18. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-19 — UC-19, UC-20, UC-21, UC-22, UC-23

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-19 Create Product** — Store Owner: Validate unique SKU and verified nominal specifications and save product identity. Do not create stock or assume valid conversion factors.
- **UC-20 Update Product Information** — Store Owner: Update permitted product name/material/nominal attributes on existing version. Preserve transacted identity and snapshots and exclude activation/conversion/policy fields.
- **UC-21 Change Product Status** — Store Owner: Activate or deactivate an existing product under eligibility checks. Preserve history and prevent inactive product from supplying new allocations.
- **UC-22 Define Packaging Conversion Version** — Store Owner: Save positive verified BOX/PIECE/m2 conversion version. Used versions are immutable and transaction snapshots unchanged. Whole pieces cannot be fractional and calibre is not a conversion factor.
- **UC-23 Configure Warehouse Stock Policy** — Store Owner: Select product/warehouse and save versioned minimumQty/targetQty with target >= minimum >= 0 and default target=minimum and actual updatedBy. No automatic RR/PO or inventory movement.

- **ACTIVE · FE-02 — Master data · SC-03.**
- **Quyền theo Report 3:** Store Owner — Perform.
- **Mã quyền trong seed hiện tại:** `product:create`→OWNER; `product:update`→OWNER.
- **Đầu vào/điều kiện:** Owner: product specs, active, positive factors và warehouse minimum hữu hạn.
- **Logic/kết quả:** Tạo/cập nhật SKU; quy cách mới thành version, giữ factor đã dùng; whole piece; ngưỡng chỉ gợi ý, không auto PO.
- **Thiết kế FE:** Product form/packaging editor phân biệt new version và edit metadata; cấm nhập factor thiếu/âm.
- **Sửa và khóa sản phẩm:** Danh sách và chi tiết dùng `product:update` cho thao tác đổi trạng thái. Trang chi tiết cũng dùng quyền này cho form sửa. Hai hộp thoại gửi `expectedUpdatedAt` từ bản ghi lúc mở, giữ nội dung khi gặp 409 và yêu cầu tải lại. Hãng, SKU, màu và đơn vị gốc chỉ đọc trong form sửa. Xem [hợp đồng sản phẩm](../be/git_doc/docs/08_api/NATIVE_MODEL_RUNTIME.md#sửa-và-đổi-trạng-thái-sản-phẩm).
- **Điểm đặt FE:** `src/features/owner/screens/products` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Đổi conversion version không đổi qtyBase lịch sử; fractional PIECE bị chặn.
- **Truy vết:** Report 3 phần II, UC-19. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** Policy theo sản phẩm/kho có minimumQty/targetQty/version/updatedBy; target mặc định minimum, target >= minimum; không thêm autoCreateAfterStocktake.

### UC-24 — View lot list

- **ACTIVE · FE-02 — Master data · SC-04.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `product_lot:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Product/manufacturer lot/tone/actual calibre tùy chọn.
- **Logic/kết quả:** List lot theo identity thật và quantity presence; chỉ Owner/Warehouse.
- **Thiết kế FE:** Filter tone/calibre riêng size, hiển thị UNKNOWN không gắn VERIFIED.
- **Điểm đặt FE:** `src/features/owner/screens/lots` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-24. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-25 — View lot details

- **ACTIVE · FE-02 — Master data · SC-04.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `product_lot:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Lot ID hoặc product+lot selection.
- **Logic/kết quả:** Lot attrs/production date/tone/calibre/stock history; không đổi lot khi xem.
- **Thiết kế FE:** Detail/trace links từ source; các quality balance riêng.
- **Điểm đặt FE:** `src/features/owner/screens/lots` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-25. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-26 — UC-26, UC-27

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-26 Create Product Lot** — Store Owner, Warehouse Staff: Create unique product/manufacturer lot/tone/calibre identity with evidence or explicit UNKNOWN. UNKNOWN is not allocatable.
- **UC-27 Update Product Lot Information** — Store Owner: Update permitted existing lot metadata with evidence/history. Never overwrite transacted identity to conceal shortages or change quantity/quality.

- **ACTIVE · FE-02 — Master data · SC-04.**
- **Quyền theo Report 3:** Store Owner — Create / Update; Warehouse Staff — Create only.
- **Mã quyền trong seed hiện tại:** `product_lot:create`→OWNER/WAREHOUSE; `product_lot:update`→OWNER.
- **Đầu vào/điều kiện:** Product tồn tại, lot/tone/calibre hoặc explicit UNKNOWN và evidence.
- **Logic/kết quả:** Owner create/update, Warehouse create only. Không sửa transacted identity để che thiếu; UNKNOWN không allocatable.
- **Thiết kế FE:** Form tạo khác edit, nút update không cấp Warehouse; evidence xác minh calibre.
- **Điểm đặt FE:** `src/features/owner/screens/lots` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Warehouse không edit lot cũ; UNKNOWN không được allocate.
- **Truy vết:** Report 3 phần II, UC-26. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-28 — View supplier list

- **ACTIVE · FE-02 — Master data · SC-05.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View.
- **Mã quyền trong seed hiện tại:** `supplier:read`→OWNER/ACCOUNTANT.
- **Đầu vào/điều kiện:** Supplier code/name/cooperation status tùy chọn.
- **Logic/kết quả:** Danh sách NCC cho Owner/Accountant, read-only.
- **Thiết kế FE:** Suppliers table có active state; create và activation quyền khác nhau.
- **Điểm đặt FE:** `src/features/owner/screens/suppliers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-28. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-29 — View supplier details

- **ACTIVE · FE-02 — Master data · SC-05.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — View.
- **Mã quyền trong seed hiện tại:** `supplier:read`→OWNER/ACCOUNTANT.
- **Đầu vào/điều kiện:** Supplier ID.
- **Logic/kết quả:** Contact và link PO/GR/SR đã lưu; không payment/debt ledger.
- **Thiết kế FE:** Detail lịch sử chứng từ, evidence phải đúng quyền.
- **Điểm đặt FE:** `src/features/owner/screens/suppliers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-29. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-30 — UC-30, UC-31, UC-32

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-30 Create Supplier** — Accountant: Validate unique supplier identity/contact and save new supplier. Creation does not grant Accountant activation rights and does not introduce an approval workflow.
- **UC-31 Update Supplier Information** — Accountant: Update existing supplier identity/contact only with audit and preserved PO/GR/SR references. Exclude cooperation status.
- **UC-32 Change Supplier Cooperation Status** — Store Owner: Activate/deactivate existing supplier with audit. Inactive suppliers cannot receive new POs and historical documents remain readable. Owner does not gain identity-edit permission.

- **ACTIVE · FE-02 — Master data · SC-05.**
- **Quyền theo Report 3:** Store Owner — Activate / Deactivate; Accountant — Create / Update.
- **Mã quyền trong seed hiện tại:** `supplier:create`→ACCOUNTANT; `supplier:update`→ACCOUNTANT; `supplier:activate`→OWNER.
- **Đầu vào/điều kiện:** Supplier identity/contact hoặc activation action.
- **Logic/kết quả:** Accountant create/update; Owner activate/deactivate. UC gộp không cấp hai bên toàn bộ quyền; inactive không dùng PO mới.
- **Thiết kế FE:** Editor contact chỉ Accountant; toggle active chỉ Owner.
- **Điểm đặt FE:** `src/features/owner/screens/suppliers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Accountant không activate, Owner không edit identity/contact.
- **Truy vết:** Report 3 phần II, UC-30. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-33 — View Customer List

- **ACTIVE · FE-02 — Master data · SC-24.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reference scope; Warehouse Staff — Delivery scope; Sales Staff — View.
- **Mã quyền trong seed hiện tại:** `customer:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Customer code/name/contact/external ID tùy chọn.
- **Logic/kết quả:** Customer delivery/contact reference; Owner/Sales đọc, Accountant reference scope, Warehouse delivery scope; không CRM/debt.
- **Thiết kế FE:** Cần dedicated customer reference UI; không tái dùng order amount/deposit làm hồ sơ khách.
- **Điểm đặt FE:** `src/features/customers` [đề xuất; chưa có dedicated screen], xem điểm tích hợp ở mục 5.5.
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-33. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-34 — View Customer Details

- **ACTIVE · FE-02 — Master data · SC-24.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reference scope; Warehouse Staff — Delivery scope; Sales Staff — View.
- **Mã quyền trong seed hiện tại:** `customer:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Customer ID.
- **Logic/kết quả:** Contact/address/source SO/WIR/return links theo scope; không receivable/giá bán.
- **Thiết kế FE:** Detail điều hướng related records, chỉ show dữ liệu cần giao cho Warehouse.
- **Điểm đặt FE:** `src/features/customers` [đề xuất; chưa có dedicated screen], xem điểm tích hợp ở mục 5.5.
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-34. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-35 — UC-35, UC-36

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-35 Create Customer Delivery Reference** — Sales Staff: Create unique customer contact/delivery/external identifier reference without CRM/commercial account data.
- **UC-36 Update Customer Delivery Reference** — Sales Staff: Update existing delivery/contact/external matching fields with source history. Do not delete referenced records or change pricing/debt/stock.

- **ACTIVE · FE-02 — Master data · SC-24.**
- **Quyền theo Report 3:** Sales Staff — Maintain contact / delivery reference.
- **Mã quyền trong seed hiện tại:** `customer:create`→SALES; `customer:update`→SALES.
- **Đầu vào/điều kiện:** Sales: contact/delivery address/external customer code.
- **Logic/kết quả:** Duy trì reference cơ bản, xử lý identity trùng, giữ SO/WIR/return history. Không sales CRM hoặc balance.
- **Thiết kế FE:** Form contact đơn giản, duplicate match trước tạo, không nút credit limit/công nợ.
- **Điểm đặt FE:** `src/features/customers` [đề xuất; chưa có dedicated screen], xem điểm tích hợp ở mục 5.5.
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-35. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-37 — Inspect and Post Goods Receipt

- **ACTIVE · FE-03 — Kiểm nhận và post GR · SC-08.**
- **Quyền theo Report 3:** Warehouse Staff — Perform in assigned warehouse.
- **Mã quyền trong seed hiện tại:** `goods_receipt_inspection:update`→WAREHOUSE; `goods_receipt_inspection:post`→WAREHOUSE.
- **Đầu vào/điều kiện:** Actual arrival/draft PO receipt, lot/pieces/packaging/quality/owner và evidence.
- **Logic/kết quả:** Warehouse inspect rồi post chỉ accepted ownership một lần, pending/rejected custody riêng. TORN không tự DAMAGED; accepted0 không GR0. GOOD chờ put-away.
- **Thiết kế FE:** Inspection splits actual/accepted GOOD/DAMAGED/pending/reject; post khác lưu kiểm; Owner/Accountant read-only.
- **Điểm đặt FE:** `src/features/owner/screens/receipts` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** accepted0 giữ ARR/INS/custody, không GR0; TORN intact không tự DAMAGED. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-37; nhánh BF-01-A3, BF-01-E1, BF-01-E2, BF-01-A4. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-38 — View warehouse and location list

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-09.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `warehouse_location:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Kho/area/location code/status tùy chọn.
- **Logic/kết quả:** List location theo kho được phép; physical warehouse không đồng nhất area.
- **Thiết kế FE:** Warehouses tree/table hiển thị location kind, không tự tạo kho theo receiving/quarantine.
- **Điểm đặt FE:** `src/features/owner/screens/warehouses` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-38. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-39 — View storage location details

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-09.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `warehouse_location:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Location ID và warehouse context.
- **Logic/kết quả:** Location metadata/status/stock by lot+quality; capacity chỉ hiện khi nguồn có, không tự đặt model field.
- **Thiết kế FE:** Show physical/available/reserved/quarantine riêng; maintenance riêng Owner.
- **Điểm đặt FE:** `src/features/owner/screens/warehouses` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-39. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-40 — UC-40, UC-41, UC-42

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-40 Create Storage Location** — Store Owner: Create unique location code/kind within existing warehouse. Only STORAGE can be allocatable.
- **UC-41 Update Storage Location Information** — Store Owner: Update permitted existing location metadata and eligibility without moving stock or bypassing freeze.
- **UC-42 Change Storage Location Status** — Store Owner: Change active status after checking actual stock/open references. A nonempty location cannot deactivate. Preserve historical references.

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-09.**
- **Quyền theo Report 3:** Store Owner — Perform.
- **Mã quyền trong seed hiện tại:** `warehouse_location:create`→OWNER; `warehouse_location:update`→OWNER.
- **Đầu vào/điều kiện:** Owner: warehouse/code/kind/active/allocatable.
- **Logic/kết quả:** Maintain metadata; chỉ STORAGE allocatable. Có stock hoặc reference mở không deactivate; không dùng master edit để move stock/bypass freeze.
- **Thiết kế FE:** Location form chặn activation sai loại và báo open stock/tasks; giữ draft lỗi.
- **Điểm đặt FE:** `src/features/owner/screens/warehouses` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-40. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-43 — View stock by lot, location, and quality status

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-10.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Assigned warehouse; Sales Staff — Available / related demand only.
- **Mã quyền trong seed hiện tại:** `inventory:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Kho/product/lot/location/quality tùy chọn.
- **Logic/kết quả:** Owned/on-hand/usable/reserved/available/custody/transit riêng; Sales available/related demand, Accountant reconciliation.
- **Thiết kế FE:** Inventory columns/filter không nhầm transit là quality; no edit balance.
- **Điểm đặt FE:** `src/features/owner/screens/inventory` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-43. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-44 — View inventory balance details

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-10.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Assigned warehouse; Sales Staff — Available / related demand only.
- **Mã quyền trong seed hiện tại:** `inventory:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Balance dimension hoặc product/lot/location/quality selection.
- **Logic/kết quả:** Chi tiết UOM/source/last movements, explain available; staging/hold/reservation không trừ hai lần.
- **Thiết kế FE:** Drill-down immutable source và quantity reconciliation; không nút manual balance save.
- **Điểm đặt FE:** `src/features/owner/screens/inventory` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-44. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-45 · Lập lệnh chuyển vị trí cho hàng đã nhập mua

- Warehouse Staff cần `stock_relocation:create` và được phân công kho. Phiếu nhập mua `POSTED` cung cấp số dư để điền kho, vị trí tiếp nhận đầu tiên, các dòng còn tồn tại vị trí và lý do trên form BF03.
- Kho chọn vị trí đích và lượng chuyển theo số dư hiện tại. Lưu tạo TransferOrder `RELOCATE`, `OPEN`. Xem lệnh với `stock_relocation:read`.

### UC-46 · Xác nhận chuyển vị trí cho hàng đã nhập mua

- Người lập lệnh có `stock_relocation:confirm` xác nhận toàn bộ lệnh một lần. Muốn chuyển nhiều đợt, tạo nhiều lệnh hoặc sửa lượng khi lệnh còn mở. Tồn chuyển giữa hai vị trí, tổng lượng kho giữ nguyên.
- Luồng dùng `src/features/location-moves/live`. [Hợp đồng BF03](../be/git_doc/docs/08_api/location-movements/README.md).

Mã UC-32/33 trong danh mục quyền cất hàng mua cũ đã ngừng áp dụng. Mã UC-32/33 trong danh mục hiện hành có nghĩa khác, xem các mục tương ứng ở trên.

### UC-47 — View location movement list

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-12.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stock_relocation:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse/movement/date/status tùy chọn.
- **Logic/kết quả:** Danh sách move cùng kho planned/actual; không TR.
- **Thiết kế FE:** Location move list read-only, tách plan và actual.
- **Điểm đặt FE:** `src/features/owner/screens/location-moves` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-47. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-48 — View location movement details

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-12.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stock_relocation:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Relocation TO ID.
- **Logic/kết quả:** Lot/from/to/planned/actual/posting history; read-only.
- **Thiết kế FE:** Detail timeline từng confirm partial, không coi planned đã move.
- **Điểm đặt FE:** `src/features/owner/screens/location-moves` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-48. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-49 — Create location movement

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-12.**
- **Quyền theo Report 3:** Warehouse Staff — Perform in assigned warehouse.
- **Mã quyền trong seed hiện tại:** `stock_relocation:create`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: from/to cùng kho, lot/quality/owner/qty/reason.
- **Logic/kết quả:** Lập relocation sau kiểm nguồn/reservation/freeze; khác kho đi BF-04. Chưa move cho đến confirm.
- **Thiết kế FE:** Chọn đích chỉ cùng kho, báo reserved/frozen; không Owner approve action.
- **Điểm đặt FE:** `src/features/owner/screens/location-moves` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-49; nhánh BF-03-A1, BF-03-E1. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-50 — Confirm actual location movement

- **ACTIVE · FE-04 — Kho/tồn/vị trí · SC-12.**
- **Quyền theo Report 3:** Warehouse Staff — Perform in assigned warehouse.
- **Mã quyền trong seed hiện tại:** `stock_relocation:confirm`→WAREHOUSE.
- **Đầu vào/điều kiện:** Open relocation và actual moved qty/location.
- **Logic/kết quả:** Post source-q/destination+q, giữ owner/lot/quality và reservation; partial còn mở/hủy phần chưa làm có lý do.
- **Thiết kế FE:** Confirm actual không tự confirm full; không giải phóng reserved stock cho đơn khác.
- **Điểm đặt FE:** `src/features/owner/screens/location-moves` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Chuyển stock reserved không tạo available mới; khác kho không dùng relocate. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-50; nhánh BF-03-A1, BF-03-E1. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-51 — View warehouse transfer list

- **ACTIVE · FE-05 — Điều chuyển liên kho · SC-13.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Assigned warehouses; Sales Staff — Related demand progress.
- **Mã quyền trong seed hiện tại:** `stock_transfer:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** From/to warehouse/status tùy chọn.
- **Logic/kết quả:** Transfer progress theo scope; Sales chỉ nhu cầu liên quan, Accountant reconciliation.
- **Thiết kế FE:** List TR, dispatched/received/transit khác unissued remainder.
- **Điểm đặt FE:** `src/features/owner/screens/transfers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-51. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-52 — View warehouse transfer details

- **ACTIVE · FE-05 — Điều chuyển liên kho · SC-13.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Assigned warehouses; Sales Staff — Related demand progress.
- **Mã quyền trong seed hiện tại:** `stock_transfer:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** TR ID.
- **Logic/kết quả:** Approved/requested/TD/MWTR/quality/transit/variance/TO và whole-TR closure.
- **Thiết kế FE:** Detail từng release, không badge completed chỉ vì một MWTR matched.
- **Điểm đặt FE:** `src/features/owner/screens/transfers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-52. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-53 — Create Transfer Request

- **ACTIVE · FE-05 — Điều chuyển liên kho · SC-13.**
- **Quyền theo Report 3:** Warehouse Staff — Create.
- **Mã quyền trong seed hiện tại:** `stock_transfer:create`→WAREHOUSE; `stock_transfer:update`→WAREHOUSE.
- **Đầu vào/điều kiện:** Need physical transfer, distinct source/dest, product/lot/qty/date/reason.
- **Logic/kết quả:** Warehouse xem UC-117; direct dispatch dùng BF-06, same kho dùng BF-03; submit TR version chưa post.
- **Thiết kế FE:** TR create có shortage/source choice, không mặc định chuyển qua kho chính.
- **Điểm đặt FE:** `src/features/owner/screens/transfers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-53. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-54 — Review Transfer Request

- **ACTIVE · FE-05 — Điều chuyển liên kho · SC-13.**
- **Quyền theo Report 3:** Store Owner — Approve / reject / return; not requester.
- **Mã quyền trong seed hiện tại:** `stock_transfer:approve`→OWNER.
- **Đầu vào/điều kiện:** TR pending/current version, Owner khác requester, approved line qty.
- **Logic/kết quả:** Approve/reject/return; approved reserve source atomic, total không đổi; thiếu receiver độc lập thì chờ.
- **Thiết kế FE:** Review version/stock/freeze và receiver responsibility; không thêm Owner TO approval.
- **Điểm đặt FE:** `src/features/owner/screens/transfers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** TR creator có Owner role vẫn không approve chính mình.
- **Truy vết:** Report 3 phần II, UC-54; nhánh BF-04-E1. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-55 — Record Transfer Dispatch

- **ACTIVE · FE-05 — Điều chuyển liên kho · SC-13.**
- **Quyền theo Report 3:** Warehouse Staff — Draft TD before picking; confirm TO execution; post actual handover.
- **Mã quyền trong seed hiện tại:** `stock_transfer:dispatch`→WAREHOUSE.
- **Đầu vào/điều kiện:** Approved TR, draft TD, actual pick/TO khi staging, handover evidence.
- **Logic/kết quả:** TD draft trước picking; chỉ post actual handover source→transit, không GI thêm/không credit đích; nhiều releases, TR đóng khi đủ điều kiện toàn bộ.
- **Thiết kế FE:** Tách Save TD / Confirm picking / Post handover; hiển thị transit remainder và independent receipt.
- **Điểm đặt FE:** `src/features/owner/screens/transfers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** TD draft không giảm tồn; post source→transit, không thêm GI và không credit destination. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-55; nhánh BF-04-E1, BF-04-E3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-56 — Review Transfer Difference Resolution

- **ACTIVE · FE-05 — Điều chuyển liên kho · SC-13.**
- **Quyền theo Report 3:** Store Owner — Review transfer variance.
- **Mã quyền trong seed hiện tại:** `stock_transfer:update`→WAREHOUSE; `stock_transfer:approve_variance`→OWNER.
- **Đầu vào/điều kiện:** Transfer discrepancy line/evidence/resolution proposal/current version.
- **Logic/kết quả:** Owner duyệt recover/additional receipt/return-source/loss đúng lượng, khác proposer. Damaged physically received không lost transit; decision chưa post.
- **Thiết kế FE:** Resolution theo từng dòng/quality, thiếu căn cứ giữ open, không edit TD/MWTR gốc.
- **Điểm đặt FE:** `src/features/owner/screens/transfers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Đã nhận3DAMAGED không lại ghi loss3 transit.
- **Truy vết:** Report 3 phần II, UC-56; nhánh BF-04-E3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-57 — View Copied Sales Order List

- **ACTIVE · FE-06 — SO/xuất/giao · SC-16.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Related execution; Sales Staff — Own / assigned demand.
- **Mã quyền trong seed hiện tại:** `sales_order:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** SO source/customer/date/state filter tùy chọn.
- **Logic/kết quả:** List copied source + issued/net delivered/outstanding/DELIVERED/COMPLETED; read-only theo own/assigned.
- **Thiết kế FE:** Thay orders demo columns amount bằng nguồn và tiến độ; nhiều milestones riêng.
- **Điểm đặt FE:** `src/features/orders` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-57; nhánh BF-06-A1, BF-06-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-58 — View Copied Sales Order Details

- **ACTIVE · FE-06 — SO/xuất/giao · SC-16.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Related execution; Sales Staff — Own / assigned demand.
- **Mã quyền trong seed hiện tại:** `sales_order:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** SO ID/current source history.
- **Logic/kết quả:** Detail source lines/WIR/OD/GI/POD/PAY-CFM/cancellation/FD reopening; không pricing/invoice math.
- **Thiết kế FE:** Source-chain timeline, gross vs net dispatch, errors/evidence by record scope.
- **Điểm đặt FE:** `src/features/orders` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-58; nhánh BF-06-A1, BF-06-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-59 — Create Copied Sales Order

- **ACTIVE · FE-06 — SO/xuất/giao · SC-16.**
- **Quyền theo Report 3:** Sales Staff — create copied SO.
- **Mã quyền trong seed hiện tại:** `sales_order:create`→SALES.
- **Đầu vào/điều kiện:** Sales: verified source order+line/evidence, customer/address/needDate/product/qty/UOM/tone/calibre.
- **Logic/kết quả:** Copy source duy nhất; chỉ provider version khi có, phone/Zalo phải có recorded order. Save SO không stock/reservation.
- **Thiết kế FE:** Create copied order form có source verification, duplicate dẫn existing/conflict; không báo giá/đặt cọc.
- **Điểm đặt FE:** `src/features/orders` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-59; nhánh BF-06-E1. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** Sau lưu SO thành công, đánh giá nguồn và hỏi tạo RR nếu còn thiếu; chỉ mở form khi user chọn. Ghi sự kiện SALES_ORDER_SAVED có version để đánh giá thiếu và Notification theo scope; RR có thể dùng SO-line trước khi có WIR.

### Implementation family UC-60 — UC-60, UC-61

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-60 Update Eligible Sales Order Remainder** — Sales Staff: Update only unexecuted or GR-FD-received-back not-redelivered quantities after resolving current dependent tasks/commitments. Preserve verified source/gross ledger and recompute version.
- **UC-61 Cancel Eligible Sales Order Remainder** — Sales Staff: Cancel only eligible remainder after resolving OD/WIR tasks/holds and append cancellation history. Off-site unresolved stock cannot cancel. Recompute SO/version and invalidate stale PAY-CFM authority.

- **ACTIVE · FE-06 — SO/xuất/giao · SC-16.**
- **Quyền theo Report 3:** Sales Staff — Edit/cancel unexecuted or GR-FD-received-back, not-redelivered quantity.
- **Mã quyền trong seed hiện tại:** `sales_order:update`→SALES.
- **Đầu vào/điều kiện:** Sales: original SO/version, requested change/cancel and eligible line qty/reason.
- **Logic/kết quả:** Chỉ unissued hoặc GR-FD received-back not-redelivered. Xử lý OD/WIR/task/reservations, append cancellations/recalc version, không hủy off-site unresolved.
- **Thiết kế FE:** Show cancellableQty từ server; stale không dùng totalOrdered-issuedGross tự tính.
- **Điểm đặt FE:** `src/features/orders` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Hàng PGI chưa về không được cancel; GR-FD về chưa redeliver mới đủ điều kiện.
- **Truy vết:** Report 3 phần II, UC-60; nhánh BF-06-A1, BF-06-A2, BF-06-A3. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** SO thay lượng/nguồn/ngày cần phải đánh giá lại nhu cầu và pending coverage; mở Notification cũ không dùng snapshot cũ để tạo RR.

### UC-62 — View Outbound Delivery List

- **ACTIVE · FE-06 — SO/xuất/giao · SC-22.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Related execution; Sales Staff — Own / assigned demand.
- **Mã quyền trong seed hiện tại:** `outbound_delivery:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** OD warehouse/source/status/date filter tùy chọn.
- **Logic/kết quả:** List OD của linked WIR, read-only theo scope; original/replacement không duplicate demand.
- **Thiết kế FE:** OD view tách WIR; labels planned/issued/net reopened.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-62. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-63 — View Outbound Delivery Details

- **ACTIVE · FE-06 — SO/xuất/giao · SC-22.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Related execution; Sales Staff — Own / assigned demand.
- **Mã quyền trong seed hiện tại:** `outbound_delivery:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** OD ID.
- **Logic/kết quả:** Detail WIR line allowance/warehouse/reservations/picking/GI/POD/replacement commitment history.
- **Thiết kế FE:** Show warehouse-specific release, transferred commitment và remaining, links theo quyền.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-63. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-64 — Create Outbound Delivery

- **ACTIVE · FE-06 — SO/xuất/giao · SC-22.**
- **Quyền theo Report 3:** Sales Staff — Plan OD/reuse or transfer reopened commitment without duplicate demand.
- **Mã quyền trong seed hiện tại:** `outbound_delivery:create`→SALES; `outbound_delivery:update`→SALES.
- **Đầu vào/điều kiện:** Sales: saved SO/WIR lines/current versions/warehouse/qty, optional reopening transfer.
- **Logic/kết quả:** Lập OD theo WIR allowance, reserve compatible stock một lần. GR-FD posted mới reopen; reuse OD hoặc transfer versioned commitment, không demand mới.
- **Thiết kế FE:** Release editor dùng net allowance server, source OD replacement link; no auto-new SO/WIR.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Replacement OD chỉ chuyển reopened commitment, không nhân WIR/SO demand.
- **Truy vết:** Report 3 phần II, UC-64; nhánh BF-04-A1, BF-06-E1, BF-06-A1. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-65 — View Picking Task List

- **ACTIVE · FE-06 — SO/xuất/giao · SC-23.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Assigned warehouse; Sales Staff — Related progress.
- **Mã quyền trong seed hiện tại:** `picking_task:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Picking task/warehouse/source/status filters.
- **Logic/kết quả:** List assigned picking TO liên quan OD/GI draft, Sales chỉ progress.
- **Thiết kế FE:** Task list có status/remainder/reservation, không Owner approval button.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests/step` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-65. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-66 — View Picking Task Details

- **ACTIVE · FE-06 — SO/xuất/giao · SC-23.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Assigned warehouse; Sales Staff — Related progress.
- **Mã quyền trong seed hiện tại:** `picking_task:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Picking task ID.
- **Logic/kết quả:** Required lot/location/assigned/reserved/actual/shortage/defect evidence.
- **Thiết kế FE:** Detail requested vs actual, FIFO suggestion không override compatibility.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests/step` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-66. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-67 — Create Picking Task

- **ACTIVE · FE-06 — SO/xuất/giao · SC-23.**
- **Quyền theo Report 3:** Warehouse Staff — Perform; PGI only on actual handover.
- **Mã quyền trong seed hiện tại:** `picking_task:create`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: OD + GI-S draft, compatible eligible stock/reservations.
- **Logic/kết quả:** Tạo picking TO sau draft GI; chọn compatible trước FIFO, substitutions có consent/reason; total chưa giảm.
- **Thiết kế FE:** Pick planner chỉ lot verified/quality/location đúng; create task khác confirm.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests/step` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-67. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-68 — Confirm Picking Task

- **ACTIVE · FE-06 — SO/xuất/giao · SC-23.**
- **Quyền theo Report 3:** Warehouse Staff — Perform; PGI only on actual handover.
- **Mã quyền trong seed hiện tại:** `picking_task:confirm`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: open picking TO, actual BOX/PIECE/lot/location/quality/evidence.
- **Logic/kết quả:** Confirm storage→staging + reservation, partial/defect tách; shortage unexplained BF-05, defects BF-02. Handover chưa có không PGI; unpick có trace.
- **Thiết kế FE:** Actual input và defect/shortage reason, giữ remainder; không silent balance edit.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests/step` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Pick20 bàn giao18 chỉ PGI18; 2 staged/unpick giữ trace. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-68; nhánh BF-06-E2, BF-06-A2. Áp dụng BR chung và EX-01–05 khi liên quan.

> The UC-69–92 notes below preserve the older approved catalogue baseline. Where its OD, delivery-order or customer-custody assumptions differ from the current implementation, use the 26 November summary above and the linked backend contracts; new direct customer returns inspect without custody and supplier ACK/closure do not post stock again.

### UC-69 — View goods issue list

- **ACTIVE · FE-06 — SO/xuất/giao · SC-17.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Assigned warehouse; Sales Staff — Related progress.
- **Mã quyền trong seed hiện tại:** `goods_issue:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Source request/issue date/status filters.
- **Logic/kết quả:** List GI theo nguồn thực, draft khác posted; progress xem theo quyền.
- **Thiết kế FE:** GI list riêng hoặc tab source chain, lượng planned khác actual.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-69. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-70 — View goods issue details

- **ACTIVE · FE-06 — SO/xuất/giao · SC-17.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Assigned warehouse; Sales Staff — Related progress.
- **Mã quyền trong seed hiện tại:** `goods_issue:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** GI ID.
- **Logic/kết quả:** Lot/location/prepared/actual issued và source post batch/history.
- **Thiết kế FE:** Show draft/post/handovers; print committed state không tác động tồn.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-70. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-71 — UC-71, UC-72

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-71 Create goods issue** — Warehouse Staff creates a source-backed GI-S DRAFT from an active OD and its remaining reservations. Creation preserves lot/conversion/source references and does not change inventory balances.
- **UC-72 Update goods issue** — Warehouse Staff edits/cancels unstarted drafts, creates/confirms picking through its own permissions, and posts confirmed handover. PGI rechecks scope/version/reservations/freeze and deducts stock atomically once. POSTED quantities are immutable; PGI does not mean POD or order completion.

- **ACTIVE · FE-06 — SO/xuất/giao · SC-17.**
- **Quyền theo Report 3:** Warehouse Staff — Draft GI-S before picking; post actual handover once.
- **Mã quyền trong seed hiện tại:** `goods_issue:create`→WAREHOUSE; `goods_issue:post`→WAREHOUSE.
- **Đầu vào/điều kiện:** OD/version; draft trước picking; post cần actual picked/TO/handover/stock/evidence.
- **Logic/kết quả:** Warehouse save GI DRAFT không stock; actual handover PGI một lần theo net cap. Print từ commit; sau PGI fail delivery dùng FD, không sửa GI/POD giả.
- **Thiết kế FE:** Tách draft/confirm pick/post/print, timeout tra operation cùng key; thiếu ảnh sau PGI chỉ về POD.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Retry/print/email fail không PGI lần hai; PGI không tự DELIVERED/COMPLETED. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-71; nhánh BF-06-A2, BF-06-E3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-73 — View defective goods list

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-11.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `defect:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse/lot/status/reason tùy chọn.
- **Logic/kết quả:** Danh sách defect source/unresolvedQty/disposition theo scope.
- **Thiết kế FE:** Show isolation/hold vs executed outcome, tránh icon damaged=đã hủy.
- **Điểm đặt FE:** `src/features/owner/screens/defective-goods` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-73. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-74 — View defective goods details

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-11.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `defect:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Defect case ID.
- **Logic/kết quả:** Affected source/owner/custody/qty/evidence/decision/outcomes; không giảm lặp giữa cases.
- **Thiết kế FE:** Timeline actual outcomes, separate quarantine/supplier return/scrap.
- **Điểm đặt FE:** `src/features/owner/screens/defective-goods` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-74. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-75 — UC-75, UC-76

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-75 Record Defect Inspection and Immediate Hold** — Warehouse Staff: Record affected lot/location/owner/quantity and evidence and immediately block allocation. Under B1 freeze save balance-neutral hold without quality/location/quantity changes.
- **UC-76 Submit Defective Goods Disposition Proposal** — Warehouse Staff: Use recorded inspection/hold to submit outside-freeze disposition to UC-77 or stocktake plan to UC-102. Supplier return routes BF-08 without Owner. Keep hold until authorized execution/closure.

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-11.**
- **Quyền theo Report 3:** Warehouse Staff — Inspect / isolate / propose.
- **Mã quyền trong seed hiện tại:** `defect:create`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: defect source/lot/location/owner/qty/photo; stocktake scope nếu có.
- **Logic/kết quả:** Block allocation ngay; ngoài freeze propose disposition; SR đi BF-08; trong B1 chỉ hold/evidence và ST plan, không quality/location post thường.
- **Thiết kế FE:** Mode frozen rõ, show hold active và “chờ chốt kiểm kê”; thông báo Sales/replan.
- **Điểm đặt FE:** `src/features/owner/screens/defective-goods` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Defect dưới freeze ghi hold ngay nhưng không đổi balance/snapshot.
- **Truy vết:** Report 3 phần II, UC-75; nhánh BF-02-E1, BF-02-A1, BF-06-E2. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-77 — Approve or reject defective goods disposition

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-11.**
- **Quyền theo Report 3:** Store Owner — Approve on-site scrap/regrade/release outside ST; not requester.
- **Mã quyền trong seed hiện tại:** `defect:approve`→OWNER.
- **Đầu vào/điều kiện:** Owner: outside-freeze disposition version/action/qty/evidence, khác requester.
- **Logic/kết quả:** Approve/reject/return scrap/regrade/release; SR không cần, B1 qua UC-104. Decision không deduct.
- **Thiết kế FE:** Review chính xác action+quantity, route B1 plan thay duplicate approval.
- **Điểm đặt FE:** `src/features/owner/screens/defective-goods` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** SR không bị yêu cầu UC-77/Owner approval; B1 chỉ UC-104.
- **Truy vết:** Report 3 phần II, UC-77; nhánh BF-02-A2, BF-08-A2. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-78 — Record approved defective goods disposition

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-11.**
- **Quyền theo Report 3:** Warehouse Staff — Execute approved on-site action outside freeze; B1 through UC-105.
- **Mã quyền trong seed hiện tại:** `defect:execute`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: approved outside-freeze action và actual execution/evidence.
- **Logic/kết quả:** Scrap actual giảm một lần, regrade/release total-preserving; SR chỉ UC-91 trừ, B1 UC-105 post.
- **Thiết kế FE:** Execution form actual qty/evidence, không áp UC-78 dưới freeze.
- **Điểm đặt FE:** `src/features/owner/screens/defective-goods` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Không vừa BF-02 deduct rồi GI-SR deduct cùng lượng; ordinary post bị freeze chặn. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-78; nhánh BF-02-A2, BF-02-E2, BF-08-A2. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-79 — View customer return list

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-18.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — External follow-up; Warehouse Staff — Inspection / receipt scope; Sales Staff — Own / assigned returns.
- **Mã quyền trong seed hiện tại:** `customer_return:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Mode CR/FD/source/reason/inspection/date/status filters.
- **Logic/kết quả:** CR nguồn POD/custody/D6/decision; FD GI/failure/ARR/GR-FD/reopened net. Sales chỉ related returns.
- **Thiết kế FE:** Mode badge và filter thật, không gộp mọi receipt vào accepted CR.
- **Điểm đặt FE:** `src/features/owner/screens/customer-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-79. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-80 — View customer return details

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-18.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — External follow-up; Warehouse Staff — Inspection / receipt scope; Sales Staff — Own / assigned returns.
- **Mã quyền trong seed hiện tại:** `customer_return:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** CR/FD ID.
- **Logic/kết quả:** Detail source/condition/assessment versions/decision/GR/custody hoặc FD reopening; external finance độc lập.
- **Thiết kế FE:** Hai detail modes, không Owner approve/D6 cho FD, latest vs history rõ.
- **Điểm đặt FE:** `src/features/owner/screens/customer-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-80. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-81 — Create Customer Return Request

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-18.**
- **Quyền theo Report 3:** Sales Staff — Create / check source and conditions.
- **Mã quyền trong seed hiện tại:** `customer_return:create`→SALES.
- **Đầu vào/điều kiện:** Sales: customer-received POD/GI hoặc verified historical source, qty/reason/terms evidence.
- **Logic/kết quả:** Create CR/OPEN claim trong cap received - posted GR-CR - OPEN CR; UNKNOWN chờ, excluded không GR; chưa owned receipt/refund/reopen.
- **Thiết kế FE:** Return source chọn phần đã khách nhận; lịch sử cần verification Accountant, không dùng mọi PGI.
- **Điểm đặt FE:** `src/features/owner/screens/customer-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** CR dùng received POD cap, không gross PGI; historical source chưa verified phải chờ.
- **Truy vết:** Report 3 phần II, UC-81; nhánh BF-06-E3, BF-07-A1, BF-07-E2, BF-07-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-82 — UC-82, UC-83

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-82 Decide Ordinary Customer Return Acceptance** — Sales Staff: Require latest Warehouse inspection and verified ordinary GOOD/UNUSED terms/deadline/source cap. Sales may accept/reject own ordinary CR. Save STANDARD_ACCEPTANCE by line/version without stock posting.
- **UC-83 Review Eligible Customer Return Exception** — Store Owner: Require latest inspection/assessment and eligible exception not excluded by D6. Owner differs from requester. Record EXCEPTION_APPROVAL accept/reject/return by exact version. Never override installed/customer-damaged/verified-overdue exclusions.

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-18.**
- **Quyền theo Report 3:** Store Owner — Eligible EXCEPTION_APPROVAL only; not requester; Sales Staff — STANDARD_ACCEPTANCE after inspection; own ordinary CR allowed.
- **Mã quyền trong seed hiện tại:** `customer_return:accept`→SALES; `customer_return:approve_exception`→OWNER.
- **Đầu vào/điều kiện:** Current Warehouse inspection/latest assessment+version, decision kind/line qty/reason.
- **Logic/kết quả:** Sales STANDARD_ACCEPTANCE ca thường kể cả creator; Owner EXCEPTION_APPROVAL khác proposer chỉ eligible exception. PENDING/INELIGIBLE không vượt; đổi case/version review mới.
- **Thiết kế FE:** Nút riêng ordinary/exception theo role/assessment; decision từng quantity; không generic Owner approve all.
- **Điểm đặt FE:** `src/features/owner/screens/customer-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sales own ordinary inspected CR được phép; Owner không override installed/customer-damaged/overdue.
- **Truy vết:** Report 3 phần II, UC-82; nhánh BF-07-E1, BF-07-A2, BF-07-E2. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-84 — UC-84, UC-85

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-84 Inspect Customer Return** — Warehouse Staff: Require actual CR goods and eligible customer-received source. Record customer custody and append D6 assessment/evidence by quantity. UNKNOWN waits and decision follows proper UC-82 family. No owned receipt.
- **UC-85 Inspect Failed-Delivery Intake** — Warehouse Staff: Require posted undelivered GI-S line and failure/actual arrival evidence. Record ARR/INS and quality with shared POD+GR-FD+OPEN-FD cap. No customer custody/D6/Owner acceptance and no demand reopening before posting.

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-18.**
- **Quyền theo Report 3:** Warehouse Staff — Inspect CR/custody/D6 or GI-linked FD without customer custody.
- **Mã quyền trong seed hiện tại:** `customer_return:inspect`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: actual CR arrival/source hoặc FD posted undelivered GI/failure evidence.
- **Logic/kết quả:** CR custody+inspection+D6 assessment append; FD ARR/INS và source claim không custody khách/D6/approval. Chưa post owned/reopen.
- **Thiết kế FE:** Mode-specific input packaging/use/deadline chỉ CR; FD trip/source/actual quality; upload states rõ.
- **Điểm đặt FE:** `src/features/owner/screens/customer-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** FD không D6/custody khách/POD giả; CR unknown deadline vẫn PENDING.
- **Truy vết:** Report 3 phần II, UC-84; nhánh BF-07-E1, BF-07-A2. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-86 — UC-86, UC-87

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-86 Post Customer Return Receipt** — Warehouse Staff: Require latest CR inspection and decision matching kind/actor/version. Post accepted GR-CR once and convert matching customer custody without double physical arrival. Rejected goods remain custody. Do not reopen demand.
- **UC-87 Post Failed-Delivery Receipt** — Warehouse Staff: Require actual GI-linked FD inspection/failure evidence and source allowance. Atomically post GR-FD and consume claim and reopen exact original SO/WIR/OD net quantity/version. Do not create duplicate demand or separate reopening command.

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-18.**
- **Quyền theo Report 3:** Warehouse Staff — Post GR-CR under proper decision or GR-FD with atomic net reopening.
- **Mã quyền trong seed hiện tại:** `customer_return:post`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: CR current eligible decision hoặc actual FD inspection/evidence/claim, current source versions.
- **Logic/kết quả:** CR accepted ownership convert custody; rejected đến actual handback. FD receipt+claim consume+reopen original net/version cùng commit; quality split và put-away; CR không reopen.
- **Thiết kế FE:** Hai command modes/preview effects rõ, same-key retry; FD kết quả cho Sales wait/redeliver/cancel.
- **Điểm đặt FE:** `src/features/owner/screens/customer-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** PGI10/POD7 chỉ FD3; rollback receipt cũng rollback reopening; GR-CR không reopen. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-86; nhánh BF-06-E3, BF-07-E1, BF-07-A2, BF-07-E2, BF-07-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-88 — View supplier return request list

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-19.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Agreement / reconciliation scope; Warehouse Staff — Assigned warehouse.
- **Mã quyền trong seed hiện tại:** `supplier_return:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** Supplier/lot/reason/agreement/reconciliation filters.
- **Logic/kết quả:** List SR source receipt/qty/agreement/warehouse status; không pending Owner approval.
- **Thiết kế FE:** Label thỏa thuận/chờ xuất/ACK/đối chiếu, bỏ approve-SR path trong UC.
- **Điểm đặt FE:** `src/features/owner/screens/supplier-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-88. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-89 — View supplier return request details

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-19.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Agreement / reconciliation scope; Warehouse Staff — Assigned warehouse.
- **Mã quyền trong seed hiện tại:** `supplier_return:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** SR ID.
- **Logic/kết quả:** Lot/location/source GR/verified agreement/actual GI/ACK/Accountant resolution.
- **Thiết kế FE:** Timeline agreement trước dispatch khác ACK sau dispatch; Owner read-only.
- **Điểm đặt FE:** `src/features/owner/screens/supplier-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-89. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-90 — Create Supplier Return Request

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-19.**
- **Quyền theo Report 3:** Warehouse Staff — Propose/isolate; Accountant agreement, no Owner.
- **Mã quyền trong seed hiện tại:** `supplier_return:create`→WAREHOUSE; `supplier_return:update`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: NCC/PO-GR/source lot/location/owner/qty/reason/evidence.
- **Logic/kết quả:** Create SR và block defect/reserve GOOD; request Accountant agreement, chưa giảm stock; không dùng BF-02 approval làm gate.
- **Thiết kế FE:** SR editor source lines và owned/custody phân biệt; no Owner approval modal.
- **Điểm đặt FE:** `src/features/owner/screens/supplier-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** SR không có route Owner approval; proposal không trừ stock, GOOD được reserve/defect block.
- **Truy vết:** Report 3 phần II, UC-90; nhánh BF-08-A1. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-91 — Confirm Supplier Return Dispatch

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-19.**
- **Quyền theo Report 3:** Warehouse Staff — Post actual agreed GI-SR/custody release; no Owner.
- **Mã quyền trong seed hiện tại:** `supplier_return:dispatch`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: Accountant-verified agreement đúng source/qty/version/evidence, actual pick/handover.
- **Logic/kết quả:** GI-SR owned deduct một lần hoặc custody release chỉ custody; consume hold; chờ actual ACK, không Owner.
- **Thiết kế FE:** Confirm actual quantity/handover theo agreed allowance; show no ACK yet không phải fail dispatch.
- **Điểm đặt FE:** `src/features/owner/screens/supplier-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** NCC lấy4 custody chưa owned chỉ giảm custody; ACK không trừ thêm. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-91; nhánh BF-02-E2, BF-08-E1. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-92 — Review Supplier Return Closure

- **ACTIVE · FE-07 — Hàng lỗi/CR/FD/SR · SC-19.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconcile and close accounted warehouse quantities.
- **Mã quyền trong seed hiện tại:** `supplier_return:close`→ACCOUNTANT.
- **Đầu vào/điều kiện:** Accountant: actual GI/ACK và evidenced agreed resolution từng quantity.
- **Logic/kết quả:** Đối chiếu/đóng khi mọi lượng accounted; missing/disputed giữ open; finance independent. Không trừ/thu tiền hay Owner review.
- **Thiết kế FE:** Closure summary accounted/unresolved + separate finance badge, không nút Owner duyệt.
- **Điểm đặt FE:** `src/features/owner/screens/supplier-returns` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Dispute chưa resolve chặn close; finance pending không bắt phần kho chờ nếu đã accounted.
- **Truy vết:** Report 3 phần II, UC-92; nhánh BF-08-E2, BF-08-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-93 — View stocktake list

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-14.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stocktake:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse/scope/cutoff/status filters.
- **Logic/kết quả:** List phiên theo quyền Owner/Warehouse; PLANNED khác snapshot active.
- **Thiết kế FE:** Show scheduled vs activated/cutoff, freeze badge.
- **Điểm đặt FE:** `src/features/owner/screens/stocktakes` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-93. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-94 — View stocktake details

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-14.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stocktake:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Stocktake ID.
- **Logic/kết quả:** Snapshot/count attempts/recounts/quality-location variance và hold; không lấy current balance thay book.
- **Thiết kế FE:** Detail blind count/selected attempt/history rõ; blank khác0.
- **Điểm đặt FE:** `src/features/owner/screens/stocktakes` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-94. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-95 — Create Stocktake Session

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-14.**
- **Quyền theo Report 3:** Store Owner — Plan session.
- **Mã quyền trong seed hiện tại:** `stocktake:create`→OWNER.
- **Đầu vào/điều kiện:** Owner: kho/location/date/counters/target scope.
- **Logic/kết quả:** Plan monthly/targeted, kiểm feasibility/overlap; lưu PLANNED chưa freeze/snapshot. Không job auto session.
- **Thiết kế FE:** Create session form chọn kho thực và counter assignment; activation riêng.
- **Điểm đặt FE:** `src/features/owner/screens/stocktakes` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-95; nhánh BF-05-E1. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-96 — UC-96, UC-97

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-96 Activate Stocktake Session** — Warehouse Staff: Require Owner-planned scope and resolved open tasks/no overlap. Atomically freeze and save immutable snapshot. Export snapshot sheet through UC-121. Do not post stock.
- **UC-97 Record Stocktake Count Attempt** — Warehouse Staff: Require activated locked scope. Append actual count/recount with BOX/PIECE/quality/owner and actor/time. Blank differs from zero. Add found rows without rewriting snapshot and record immediate B1 holds. No balance posting.

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-14.**
- **Quyền theo Report 3:** Warehouse Staff — Count / reconcile / propose within locked scope.
- **Mã quyền trong seed hiện tại:** `stocktake:update`→WAREHOUSE.
- **Đầu vào/điều kiện:** Owner-planned scope, resolved tasks, no overlapping freeze; Warehouse actual counts.
- **Logic/kết quả:** Activate snapshot+freeze atomic; append BOX/PIECE/quality/owner count/recount; found row book0; xác nhận `EMPTY_LOCATION` giữ append-only. Nếu xác nhận trống sai, Warehouse Staff được giao dùng correction command riêng với `emptyCountId`, lý do và evidence để tạo snapshot/count `DISCOVERED` liên kết, không sửa lịch sử. No balance posting.
- **Thiết kế FE:** Count inputs nullable string, explicit zero; retain attempts/new-found rows; no auto-unlock on reload/error.
- **Điểm đặt FE:** `src/features/owner/screens/stocktakes` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Blank không thành zero; activation race với posting không lọt freeze; count attempts không overwrite.
- **Truy vết:** Report 3 phần II, UC-96; nhánh BF-05-E1, BF-05-A1, BF-05-E2. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-98 — UC-98, UC-99

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-98 Reconcile Stocktake Results** — Warehouse Staff: Compare selected count attempts to immutable snapshot by total/quality/location and substantiate causes. Direct substantiated plan or recount via count UC. Do not unlock in reconciliation.
- **UC-99 Close Stocktake Without Variance** — Warehouse Staff: Require zero quantity/quality/location variance and no unresolved hold/task in locked scope. Atomically close eligible scope/unlock without ADJ0 or inventory posting. Quality-only mismatch must use resolution approval/closure.

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-14.**
- **Quyền theo Report 3:** Warehouse Staff — Count / reconcile / propose within locked scope.
- **Mã quyền trong seed hiện tại:** `stocktake:reconcile`→WAREHOUSE.
- **Đầu vào/điều kiện:** Complete valid counts/selected attempts + immutable snapshot/current version.
- **Logic/kết quả:** Compare quantity và quality/location riêng; đủ căn cứ plan trực tiếp, chưa rõ Start/Enter Recount lặp; no variance+no hold/task mới close/unlock.
- **Thiết kế FE:** Không bắt recount cứng; explain quality-only resolution; blank blocks completion.
- **Điểm đặt FE:** `src/features/owner/screens/stocktakes` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Có bằng chứng cho shortage2 được plan trực tiếp, chưa rõ mới recount; quality variance không giả shortage.
- **Truy vết:** Report 3 phần II, UC-98; nhánh BF-05-A1, BF-05-A2. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** Kết quả đang đếm/đối chiếu chưa là nguồn cảnh báo tồn thấp sau chốt. Hoàn tất nhánh không lệch cũng phát STOCKTAKE_CLOSED chỉ sau commit/unlock hợp lệ.

### UC-100 — View inventory adjustment request list

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-15.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stock_adjustment:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Stocktake/lot/location/approval status filter.
- **Logic/kết quả:** List adjustments/resolution, quality-only ST_RESOLUTION cũng phải nhìn thấy; read-only.
- **Thiết kế FE:** Không lọc bỏ plan delta0 có RECLASS, không biểu diễn như zero ADJ.
- **Điểm đặt FE:** `src/features/owner/screens/adjustments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-100. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-101 — View inventory adjustment request details

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-15.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stock_adjustment:read`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Resolution/adjustment ID.
- **Logic/kết quả:** Book/selected count/before-after/reason/evidence/current approval/exec/batch.
- **Thiết kế FE:** Tách quantity delta, reclass, relocation; view history immutable.
- **Điểm đặt FE:** `src/features/owner/screens/adjustments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-101. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-102 — UC-102, UC-103

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-102 Propose Stocktake Resolution** — Warehouse Staff: Save versioned ST_RESOLUTION from selected count/hold evidence. Separate nonzero DELTA from total-preserving RECLASS/location and submit to distinct Owner UC-104. No ordinary balance posting.
- **UC-103 Confirm Stocktake Resolution Execution** — Warehouse Staff: Require current UC-104-approved plan and actual Warehouse execution/evidence matching exact actions/quantities. Save execution confirmation and retain freeze/hold until UC-105 batch. Changed plan requires fresh review.

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-15.**
- **Quyền theo Report 3:** Warehouse Staff — Propose B1 delta/RECLASS/location and confirm execution.
- **Mã quyền trong seed hiện tại:** `stock_adjustment:create`→WAREHOUSE; `stock_adjustment:update`→WAREHOUSE.
- **Đầu vào/điều kiện:** Warehouse: ST/count/hold/current version, explained qty/quality/location/evidence.
- **Logic/kết quả:** Lập ST_RESOLUTION: nonzero DELTA riêng total-preserving RECLASS/RELOCATE. Bản plan/execution evidence không ordinary post; submit distinct Owner.
- **Thiết kế FE:** Plan builder hiển thị book50/count48good+2broken=>reclass2; execution theo version đã duyệt.
- **Điểm đặt FE:** `src/features/owner/screens/adjustments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Book50/count48GOOD+2broken => RECLASS2, không shortage2/ADJ0.
- **Truy vết:** Report 3 phần II, UC-102; nhánh BF-05-A2. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-104 — Approve Stocktake Resolution

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-15.**
- **Quyền theo Report 3:** Store Owner — Approve/return current B1 resolution; not requester.
- **Mã quyền trong seed hiện tại:** `stock_adjustment:approve`→OWNER.
- **Đầu vào/điều kiện:** Owner khác proposer: latest count/plan/version/hold/evidence.
- **Logic/kết quả:** Review approve/reject/return exact action/qty/version, quality-only vẫn approval; không post/unlock. Require Warehouse execution và UC-105.
- **Thiết kế FE:** Review plan diff từ version trước, reason return/recount; không nút approve-and-unlock.
- **Điểm đặt FE:** `src/features/owner/screens/adjustments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Approve không unlock; plan đổi version cần duyệt mới, Owner khác proposer.
- **Truy vết:** Report 3 phần II, UC-104; nhánh BF-05-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-105 — Clear Stocktake Difference

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-15.**
- **Quyền theo Report 3:** Store Owner — Post approved B1 batch after Warehouse execution; unlock resolved scope.
- **Mã quyền trong seed hiện tại:** `stock_adjustment:post`→OWNER.
- **Đầu vào/điều kiện:** Owner: UC-104 current approval/count/plan, Warehouse actual execution/evidence, resolvable tasks/holds.
- **Logic/kết quả:** One batch actual DELTA khác0 nếu có + RECLASS/location; only committed complete closure unlock/resolve holds. Lỗi rollback giữ freeze.
- **Thiết kế FE:** Preview actual total vs quality, pending tasks block; unknown commit lookup; no ADJ0 path.
- **Điểm đặt FE:** `src/features/owner/screens/adjustments` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Book50/count46GOOD+2broken => delta-2+RECLASS2; lỗi giữ freeze/hold và rollback tất cả. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-105; nhánh BF-05-A3, BF-05-E2. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** Ghi STOCKTAKE_CLOSED + documentVersion cùng transaction chốt/unlock. Consumer sau commit báo Warehouse đúng kho, Owner không tự tạo RR; lỗi thông báo retry riêng.

### UC-106 — Sign in to the system

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-01.**
- **Quyền theo Report 3:** Store Owner — Use; Accountant — Use; Warehouse Staff — Use; Sales Staff — Use; Administrator — Use.
- **Mã quyền trong seed hiện tại:** UC-106 dùng authenticated session; login chưa yêu cầu business permission..
- **Đầu vào/điều kiện:** Active personal username/password.
- **Logic/kết quả:** Verify hash/active server; session giữ role/permissions/warehouse scope, không default Admin rights; không log credential.
- **Thiết kế FE:** Use authApi + centralized reauth, normalize role casing, preserve failed input safely, no demo role selection as identity.
- **Điểm đặt FE:** `src/features/auth` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-106. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-107 — View account list

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-02.**
- **Quyền theo Report 3:** Administrator — View.
- **Mã quyền trong seed hiện tại:** `user:read`→ADMIN.
- **Đầu vào/điều kiện:** Admin: name/role/active-status filters và page/limit.
- **Logic/kết quả:** Account list read-only, không passwordHash; Owner không tự được quyền xem tài khoản theo baseline.
- **Thiết kế FE:** accounts/list API thật, route+permission admin, loading/empty/error.
- **Điểm đặt FE:** `src/features/accounts` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-107. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-108 — View account details

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-02.**
- **Quyền theo Report 3:** Administrator — View.
- **Mã quyền trong seed hiện tại:** `user:read`→ADMIN.
- **Đầu vào/điều kiện:** Admin: account ID.
- **Logic/kết quả:** Account detail staff single role/status/permitted operations/warehouse scope; preserve historical identity.
- **Thiết kế FE:** accounts/detail show permitted operations, không show password/hash.
- **Điểm đặt FE:** `src/features/accounts` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-108. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-109 — UC-109, UC-110, UC-111

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-109 Create Staff Account** — Administrator: Create unique staff identity/protected credentials with exactly one existing role including inactive accounts. Role/operation/warehouse assignment remains UC-112.
- **UC-110 Update Staff Account Information** — Administrator: Update permitted account profile/credentials with audit and historical actor references. Exclude status and access assignment UC-112.
- **UC-111 Change Staff Account Status** — Administrator: Activate/deactivate existing account with audit. Inactive cannot sign in and historical actors remain unchanged. This grants no business posting rights.

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-02.**
- **Quyền theo Report 3:** Administrator — Perform.
- **Mã quyền trong seed hiện tại:** `user:create`→ADMIN; `user:update`→ADMIN.
- **Đầu vào/điều kiện:** Admin: unique username/fullName/contact/password/active.
- **Logic/kết quả:** Maintain account/lock, protect credential hash/audit/actor history; role/warehouse assignments belong UC-112. Không default business approval.
- **Thiết kế FE:** Form typed create/update, không hardcoded demo password as business requirement, permissions actions riêng.
- **Điểm đặt FE:** `src/features/accounts` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Sai role/kho/version/nguồn/evidence phải từ chối; retry cùng key không nhân thao tác; kiểm boundary theo EX-01–05.
- **Truy vết:** Report 3 phần II, UC-109. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-112 — Assign roles and operation permissions

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-02.**
- **Quyền theo Report 3:** Administrator — Maintain existing role / operation / warehouse scope.
- **Mã quyền trong seed hiện tại:** `access_control:read`→ADMIN; `access_control:create`→ADMIN; `access_control:update`→ADMIN.
- **Đầu vào/điều kiện:** Admin: one existing roleCode/operation catalogue/warehouseIds và account/role version.
- **Logic/kết quả:** Gán đúng một trong 5 role/finite operations/assigned warehouses, audit changes, future requests enforce; no retired/arbitrary permissions; mỗi user đúng một role, vẫn kiểm SoD theo userId.
- **Thiết kế FE:** Permission matrix chuẩn resource:action, operation-specific; warehouse IDs thật, no admin bypass for business.
- **Điểm đặt FE:** `src/features/accounts` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Từ chối quyền retired/arbitrary, gán nhiều role và đổi role để lách SoD.
- **Truy vết:** Report 3 phần II, UC-112. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-113 — View Operational Reports

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-20.**
- **Quyền theo Report 3:** Store Owner — All report groups; Accountant — Movement; purchase/receipt; Warehouse Staff — Movement; stock; transfer; stocktake.
- **Mã quyền trong seed hiện tại:** `report:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** Report group/filter/date range/warehouse/product tùy chọn.
- **Logic/kết quả:** Owner all groups; Accountant movement+purchase/receipt; Warehouse movement+stock+transfer+stocktake. Không revenue/profit; read-only.
- **Thiết kế FE:** Chỉ tab/group được cấp, export cùng scope, stock/finance không trộn.
- **Điểm đặt FE:** `src/features/owner/screens/reports` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Accountant không đọc stocktake report chỉ vì có report:read; export giữ scope.
- **Truy vết:** Report 3 phần II, UC-113. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-114 — View stock movement log

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-21.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Purchase / supplier scope; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stock_movement:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** Product/lot/warehouse/location/type/time filters.
- **Logic/kết quả:** Movement log source/before-after/operator; Owner/Warehouse scope, Accountant purchase/supplier scope; no edit.
- **Thiết kế FE:** Movement table stable source links, distinguish paired transfer legs.
- **Điểm đặt FE:** `src/features/owner/screens/inventory` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-114. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-115 — View stock movement details

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-21.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Purchase / supplier scope; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stock_movement:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** Movement ID.
- **Logic/kết quả:** Chi tiết committed batch/source/product/lot/location/before-after/actor/time.
- **Thiết kế FE:** Detail bao gồm related legs/reversal, no “sửa số dư”.
- **Điểm đặt FE:** `src/features/owner/screens/inventory` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-115. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-116 — Trace a product lot through source documents

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-21.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Purchase / supplier scope; Warehouse Staff — View.
- **Mã quyền trong seed hiện tại:** `stock_movement:read`→OWNER/ACCOUNTANT/WAREHOUSE.
- **Đầu vào/điều kiện:** Product/lot/time range tùy chọn.
- **Logic/kết quả:** Trace receipts/transfers/issues/returns/adjustments theo chain including source SO/WIR/POD/PAY-CFM where authorized; không giả missing history.
- **Thiết kế FE:** LotTrace graph/timeline quantity/source labels, unavailable link giữ identity.
- **Điểm đặt FE:** `src/features/owner/screens/inventory` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Empty hợp lệ; invalid filter/date giữ input; truy cập detail/export/evidence ngoài scope bị chặn; GET không đổi trạng thái hoặc stock.
- **Truy vết:** Report 3 phần II, UC-116. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-117 — UC-117, UC-118, UC-119

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-117 Compare Shortage Fulfilment Options** — Store Owner, Warehouse Staff, Sales Staff: Compare compatible current available stock/holds/timely allocated incoming and pending RR by authorized shortage context. Reevaluate stale Notifications and source versions. Owner is read-only.
- **UC-118 Select Warehouse Supply Option** — Warehouse Staff: Select feasible stock/direct-dispatch/transfer/replenishment option within assigned warehouse responsibilities and save choice/source link. Create actual TR/RR only through authorized UC and do not auto-post.
- **UC-119 Confirm Customer Fulfilment Choice** — Sales Staff: Record customer fulfilment choice based on feasible options/current source versions. Save choice without automatic purchase/transfer/stock posting and route actual RR/OD to its UC.

- **ACTIVE · FE-06 — Nhu cầu và xác nhận · SC-10, SC-16.**
- **Quyền theo Report 3:** Store Owner — View; Warehouse Staff — View / select stock option; Sales Staff — View / confirm customer fulfilment.
- **Mã quyền trong seed hiện tại:** `fulfilment_option:read`→OWNER/WAREHOUSE/SALES; `fulfilment_option:select`→WAREHOUSE/SALES.
- **Đầu vào/điều kiện:** Shortage source demand/required identity/date và candidate supply.
- **Logic/kết quả:** Compare compatible available vs timely allocated incoming; Sales/Warehouse chọn direct/transfer/replenish/wait; Owner view only; không auto purchase/post.
- **Thiết kế FE:** Source option panel show available/reserved/planned supply, consent if substitute, action đúng downstream UC.
- **Điểm đặt FE:** `src/features/owner/screens/inventory` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Need80 main30 other50 compatible => đề xuất direct/transfer, không tự tạo PO50.
- **Truy vết:** Report 3 phần II, UC-117; nhánh BF-01-A1, BF-02-E1, BF-04-A1, BF-06-A1. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** Hiển thị nguồn/coverage và nút Tạo yêu cầu mở form điền sẵn. SO vừa lưu còn thiếu mới thì hỏi tạo RR, kể cả thiếu một phần; chưa rõ đánh giá không coi là nguồn0. Refresh/retry không tự lặp hộp thoại.

### UC-120 — Inspect and Post Transfer Receipt

- **ACTIVE · FE-05 — Nhận điều chuyển · SC-13.**
- **Quyền theo Report 3:** Warehouse Staff — Destination receive/post; independent from dispatcher.
- **Mã quyền trong seed hiện tại:** `stock_transfer:receive`→WAREHOUSE.
- **Đầu vào/điều kiện:** Independent destination Warehouse: TD/TR/source lines/remaining transit, actual qty/quality/evidence.
- **Logic/kết quả:** Post actual MWTR transit→destination; quality split, allocation preserved; wrong/excess unresolved; put-away/UC-56 tiếp.
- **Thiết kế FE:** Receive form actual GOOD/DAMAGED, cap transit, independent user; partial remains open.
- **Điểm đặt FE:** `src/features/owner/screens/transfers` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** TD100 nhận95GOOD+3DAMAGED => đích98/transit2; dispatcher không được nhận. Có stock effect: kiểm batch/ledger/balance/reservation/progress đồng nhất và rollback toàn bộ.
- **Truy vết:** Report 3 phần II, UC-120; nhánh BF-04-E1, BF-04-E2, BF-04-E3. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-121 — Export or Print Stocktake Count Sheet

- **ACTIVE · FE-08 — Kiểm kê/B1 · SC-14.**
- **Quyền theo Report 3:** Store Owner — Export / print; Warehouse Staff — Export / print assigned scope.
- **Mã quyền trong seed hiện tại:** `stocktake:export`→OWNER/WAREHOUSE.
- **Đầu vào/điều kiện:** Activated immutable snapshot và permitted session/location.
- **Logic/kết quả:** Export/print count sheet cutoff/scope/lot/location/quality/owner/count blanks/found rows; prefer blind. Không mutate snapshot/count/stock.
- **Thiết kế FE:** Print/download retry riêng, không export current balance như snapshot; blank spaces rõ.
- **Điểm đặt FE:** `src/features/owner/screens/stocktakes` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Print retry không snapshot/activate lại hoặc ghi count0 vào ô trống.
- **Truy vết:** Report 3 phần II, UC-121. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-122 — UC-122, UC-123

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-122 Verify Historical Customer Delivery Source** — Accountant: Verify authentic historical delivered document/line/quantity/evidence for customer-return source cap. Unknown source waits. Do not fabricate POD/provider revision/return deadline.
- **UC-123 Record External Document Reference** — Accountant: Record verified external kind/number/date/line/source/matched quantity/evidence and NOT_RECORDED/PENDING_EXTERNAL/RECORDED_EXTERNAL status. Financial follow-up is independent of warehouse closure and does not execute payment/refund or replace UC-130.

- **ACTIVE · FE-09 — Quản trị/báo cáo/truy vết · SC-28.**
- **Quyền theo Report 3:** Accountant — Record / verify external evidence.
- **Mã quyền trong seed hiện tại:** `external_reference:read`→ACCOUNTANT; `external_reference:create`→ACCOUNTANT.
- **Đầu vào/điều kiện:** Accountant: external system/kind/number/date/line/actual provider revision nếu có/correlation/evidence.
- **Logic/kết quả:** Verify history delivered/returned/openQty hoặc link purchase/GI-SR to Invoice/Credit Note/outcome; finance independent; không fake source/deadline.
- **Thiết kế FE:** Reference editor with verification/PENDING_EXTERNAL; không gọi “hoàn tiền” như thanh toán trong app.
- **Điểm đặt FE:** `src/features/external-references` [đề xuất; chưa có dedicated screen], xem điểm tích hợp ở mục 5.5.
- **Điểm kiểm chứng:** External refund/reference không thu tiền hoặc hoàn thành SO thay Sales.
- **Truy vết:** Report 3 phần II, UC-122; nhánh BF-06-E1, BF-07-A1, BF-07-A3, BF-08-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

### Implementation family UC-124 — UC-124, UC-125, UC-126, UC-127, UC-128

Các ghi chú triển khai sau áp dụng cho nhóm kế thừa, không cấp quyền cho từng UC. Đọc hợp đồng riêng tại Report 3 và crosswalk 30/10/2026.
- **UC-124 View WIR List** — Store Owner, Accountant, Warehouse Staff, Sales Staff: List saved WIR within existing role/warehouse/related-demand scope with filters/status. No mutations.
- **UC-125 View WIR Details** — Store Owner, Accountant, Warehouse Staff, Sales Staff: Require selected scoped WIR and display SO-line/OD/net commitment/reopening history with scoped evidence. No mutations.
- **UC-126 Create Linked WIR** — Sales Staff: Create WIR with saved verified original SO/line and current source version. Cumulative effective WIR commitments cannot exceed SO after valid cancellation. No physical stock posting.
- **UC-127 Update Linked WIR** — Sales Staff: Update permitted WIR commitment with current SO/WIR versions and eligible net quantity. GR-FD alone reopens demand atomically and replacement OD commitment transfer belongs UC-64. Never duplicate original demand.
- **UC-128 Cancel Eligible WIR Remainder** — Sales Staff: Cancel only unexecuted or received-back not-redelivered WIR remainder after dependent OD/task/hold resolution. Preserve history and forbid cancelling unresolved off-site quantities. No stock movement.

- **ACTIVE · FE-06 — Nhu cầu và xác nhận · SC-29.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Related execution view; Sales Staff — Manage net WIR/reopened demand; cancel eligible remainder.
- **Mã quyền trong seed hiện tại:** `issue_request:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES; `issue_request:create`→SALES; `issue_request:update`→SALES.
- **Đầu vào/điều kiện:** Sales: saved verified SO/line/version, releases/net remaining, optional posted GR-FD reopening.
- **Logic/kết quả:** Create/update/cancel WIR within SO, retain already-fulfilled commitments; reuse OD or transfer reopened commitment; cancel only unissued/back-not-redelivered after dependencies resolved.
- **Thiết kế FE:** issue-requests source picker phải chọn saved SO; show original source+net reopened+eligible cancel qty.
- **Điểm đặt FE:** `src/features/owner/screens/issue-requests` (khu vực code đã có; chức năng còn cần đối chiếu/hoàn thiện, xem mục 5.5).
- **Điểm kiểm chứng:** Không WIR thiếu saved SO, không duplicate releaseKey; FD claim chưa post không reopen.
- **Truy vết:** Report 3 phần II, UC-124; nhánh BF-06-E1, BF-06-A1. Áp dụng BR chung và EX-01–05 khi liên quan.
- **Bổ sung 3.3.0:** WIR là release của SO gốc; RR đã tạo trực tiếp từ SO phải được tính khi kiểm thiếu từ WIR, không cộng SO/WIR allocations hoặc RR trùng lượng.

### UC-129 — Confirm Customer Delivery with Photo Evidence

- **ACTIVE · FE-06 — Nhu cầu và xác nhận · SC-30.**
- **Quyền theo Report 3:** Store Owner — View; Accountant — Reconciliation scope; Warehouse Staff — Confirm / correct POD in assigned warehouse; Sales Staff — Related progress view.
- **Mã quyền trong seed hiện tại:** `delivery_confirmation:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES; `delivery_confirmation:confirm`→WAREHOUSE.
- **Đầu vào/điều kiện:** Assigned Warehouse: actual customer recipient/time/qty, POSTED GI-S same chain/current source, successfully stored same-POD photo.
- **Logic/kết quả:** Shared cap POD+GR-FD+OPEN FD≤valid PGI; confirm partial/full, active>0 full=>DELIVERED; VOID reason/history/dependency check. Không movement/reservation.
- **Thiết kế FE:** Upload-progress/failure retains POD draft; missing photo loops POD only, no PGI retry; no arbitrary URL accepted.
- **Điểm đặt FE:** `src/features/customer-deliveries` [đề xuất; chưa có dedicated screen], xem điểm tích hợp ở mục 5.5.
- **Điểm kiểm chứng:** Ảnh upload fail/khác POD không confirm; POD và FD cạnh tranh cùng cap GI; không repick/re-PGI.
- **Truy vết:** Report 3 phần II, UC-129; nhánh BF-06-E3, BF-06-A2. Áp dụng BR chung và EX-01–05 khi liên quan.

### UC-130 — Confirm Full External Payment Receipt

- **ACTIVE · FE-06 — Nhu cầu và xác nhận · SC-31.**
- **Quyền theo Report 3:** Sales Staff — confirm/correct full external receipt after DELIVERED; Store Owner — view; Accountant — reconciliation scope, no confirmation; Warehouse Staff — related progress view, no confirmation. Administrator has no right.
- **Mã quyền trong seed hiện tại:** `payment_confirmation:read`→OWNER/ACCOUNTANT/WAREHOUSE/SALES; `payment_confirmation:confirm`→SALES.
- **Đầu vào/điều kiện:** Sales: current DELIVERED SO/version, fullPaymentReceived true, receipt reference OR evidence OR nonempty note.
- **Logic/kết quả:** Recheck full delivery positive+photos/current version in transaction, unique confirmation version; CONFIRMED=>COMPLETED. Partial/unpaid/early giữ chưa hoàn thành; VOID recalculates history.
- **Thiết kế FE:** Button Sales only after actual DELIVERED; no amount/deposit math; note may suffice, photo not mandatory like POD.
- **Điểm đặt FE:** `src/features/external-payment-confirmations` [đề xuất; chưa có dedicated screen], xem điểm tích hợp ở mục 5.5.
- **Điểm kiểm chứng:** Warehouse/Accountant/Owner không confirm thay Sales; prepayment/partial không complete; version cũ vô hiệu.
- **Truy vết:** Report 3 phần II, UC-130; nhánh BF-06-A3. Áp dụng BR chung và EX-01–05 khi liên quan.

## 8. Checklist triển khai theo một UC

1. Đọc quyền/sub-operation, input, output, branch và effect của UC; xem UC trước/sau trong chuỗi nguồn. Không lấy nhãn UI/comment UC cũ thay catalogue hiện hành.
2. Đọc file hiện tại + tests + contract hai phía; phân biệt mock/schema với runtime API. Giải quyết prerequisite thực sự trong phạm vi task.
3. Thống nhất DTO/decimal string/source IDs/version/operation key/evidence/error semantics. Không phát minh source facts, warehouse assignment, return-day hoặc SLA.
4. Code đúng layer/module, reuse model/component/helpers, giữ scope/state/identity/quantity guards. Chỉ nâng abstraction khi có nhu cầu dùng thật.
5. Verify happy path + partial/zero/blank + wrong role/kho/self approval + stale/source cap + retry/evidence/freeze theo UC. Với stock/non-stock confirmation kiểm đúng việc có hoặc không ledger/balance/reservation.
6. Nghiệm thu liên flow quan trọng: SO→WIR→OD→GI draft→picking→PGI→POD→PAY-CFM; GR-FD→reopen→redelivery/cancel; CR thường/ngoại lệ; SR agreement→dispatch→ACK→close; B1 hold→plan→approval→execution→clear. Không claim flow hoàn tất chỉ từ màn hình click hoặc model validation.
7. Ghi checks đã chạy, failures/limitations, file thay đổi và contract/migration liên quan. Không tự commit.

Các ví dụ/T01–T56 là tiêu chí thiết kế, không phải lịch sử test của checkout. Tài liệu context chỉ được kiểm độ phủ UC/source/path, không xác nhận feature code đã đạt nghiệm thu.

## 9. Duy trì context

Khi UC/BR/quyền/trạng thái/contract đổi theo quyết định được chấp thuận, cập nhật đúng context FE và BE cùng nguồn chuẩn liên quan, giữ nguyên mã UC hiện hành; ghi rõ decision mới thay baseline nào. Khi checkout thay, đọc lại code/test/config thay vì tin snapshot này vĩnh viễn. Không dùng context để tự mở rộng scope hoặc tự cấp quyền triển khai/commit.

### Dấu vết nguồn tại lúc tạo — snapshot 26/10 (SHA-256 rút gọn)

- Quy trình VI: `78e4dc84a57bc129`.
- Quy trình EN (đã đọc và đối chiếu): `89262ed72d3492a2`.
- Report 3: `021f037d6a631e32`.
- Thiết kế chi tiết: `005d8d8de92e7cea`.
- Thiết kế dữ liệu VI: `989c275d5fe5045d`.
- DDL tham chiếu: `d7b09b842068ec4d`.
- Report 1: `a469eb13c263a68c`.
- Report 2: `547cfaa156ab506b`.
- Hậu kiểm 25/10: `a2c3b9d73ee895d2`.

Các hash dùng nhận biết nguồn đã đổi, không thay kiểm thử. File được tạo ngày 26/10/2026 (Asia/Saigon), chỉ tổng hợp tài liệu và đọc code; không sửa code ứng dụng, dữ liệu, index hoặc cấu hình trong lượt tạo này.


### Đồng bộ 27/10/2026 — 3.3.0

Đã cập nhật quy tắc chung và UC liên quan theo đề xuất 1.4.0 được người dùng yêu cầu áp dụng. Schema/seed có cấu trúc mới; API đánh giá/tạo RR, notification consumer và UI vẫn là thiết kế cần triển khai. Hash snapshot26/10 phía trên là lịch sử, không xác nhận nội dung nguồn hiện tại. Không tự commit.

### Đồng bộ phân quyền 28/10/2026

Model/BE dùng roleId đơn; API role lowercase và aliases roles=[role], primaryRole=role. Payload gán nhiều role bị từ chối. FE còn màn hình chọn nhiều role và cần sửa riêng; aliases chỉ tương thích đăng nhập/đọc. Chuẩn bị migration mặc định dry-run, ánh xạ userId→roleCode cho ca mơ hồ, backup và transaction trước apply; chưa chạy trên database đang dùng. Duy trì 84 bảng SQL tham chiếu, 40 collections Mongo, năm role và nguyên IDs UC/BR. Không tự commit.

Danh mục UC theo tài liệu 3.3.2: [crosswalk 30/10/2026](../be/git_doc/docs/07_ra_soat/CR-2026-10-30-UC-SPLIT.md). Giữ nguyên API và permission keys runtime; không suy ra tính năng đã triển khai từ việc tách tài liệu.

## Native returns contract — 7 November 2026

Trungph's three-iteration defects/CR/FD/SR/trace/external-reference routes now consume the backend native model contract in `building-material-management/git_doc/docs/08_api/RETURN_WORKFLOWS_NATIVE.md` (locate the paired checkout on each machine). Storage uses dedicated collections with stable embedded items, typed ownership, item conversion/packaging snapshots and attachments. UI adapters preserve display rows without restoring old collections. Actions and the owned routes/sidebar use current operation permissions, including server-defined custom roles; backend scope/version/identity checks remain authoritative. Commands carry stable idempotencyKey and parent expectedVersion, recipient/packaging facts where required, and parse native id/version/replayed receipts. The user confirmed Accountant historical customer-delivery verification with uploaded evidence; broader new-SO source gates are not changed. No localStorage demo fallback is used by these routed screens. No Atlas write or connection change was performed.


## Trung workflow UX — 7 November 2026

The routed return-workflow UI uses compact bootstrap options and scoped server-paginated record pickers instead of downloading catalogs into dropdowns. Lookups expose advisory quantities and readable product/lot/location context; every command still revalidates permissions, scope, exact quantities and source caps on the backend. Parent changes clear dependent source/quantity fields. Detection may create a hold without a disposal proposal. Actual quantities/quality/ACK outcomes are deliberately entered and stock/decision effects are reviewed before submission. Command forms retain entered work through evidence/version refreshes; closure submits only the close contract. External references refresh their current authorized source version after upload. Lot trace loads one bounded section at a time. Phone navigation collapses and overlays rather than squeezing the form. The paired backend contract and UX review are maintained in git_doc/docs/08_api/RETURN_WORKFLOWS_NATIVE.md and RETURN_WORKFLOWS_UX_REVIEW_2026-11-07.md. No additional role or commercial/payment behavior is introduced.


### Tutor terminology and line-entry update — 7 November 2026

User requested replacing modal record selection with typing and searchable dropdowns, retaining scoped server search/pagination. CR/SR use “đề nghị khách trả hàng” / “đề nghị trả hàng NCC”; defects use “báo cáo hàng lỗi”, FD uses “ghi nhận giao thất bại”. Creation of CR/SR/FD now stages each validated source line from one entry form into a table below before submitting the complete document. Unadded draft input blocks submission. No API, permissions or stock-posting rules changed. This supersedes the record-table selection interaction above.

### UX danh sách BF03/BF04 — 12/11/2026

Theo yêu cầu người dùng: chuyển vị trí/chuyển kho mở tổng quan và danh sách trước; form tạo thu gọn. GET location-movements/warehouse-transfers trả thêm summary (toàn scope trước bộ lọc), warehouses (từ đơn được phép xem), capturedAt; total vẫn là số đơn phù hợp bộ lọc. Có q tìm mã literal, from/to ISO bao gồm hai đầu, sortBy createdAt/documentNo/workflowStatus/warehouse/destinationWarehouse và sortOrder asc/desc; warehouse sort theo tên. BF03 hoàn thành CONFIRMED, chưa xong OPEN; BF04 hoàn thành COMPLETED, chưa xong các trạng thái ngoài COMPLETED/REJECTED/CANCELLED. FE hiển thị STT xuyên trang, nhãn Mã đơn, trạng thái tiếng Việt và ngày theo giờ Việt Nam; giữ quyền và command/version/key hiện hành. Xem hợp đồng [BF03](../../BE/building-material-management/git_doc/docs/08_api/location-movements/README.md) và [BF04](../../BE/building-material-management/git_doc/docs/08_api/transfers/BF04_API.md). Không tải toàn bộ hồ sơ về FE để tính thống kê.

### Trang riêng cho tạo/xem/cập nhật chuyển hàng — 12/11/2026

Quyết định UX mới của người dùng thay cách tạo thu gọn trong danh sách ở ghi chú trước: `/location-moves/create`, `/transfers/create` là trang tạo riêng; lưu thành công chuyển tới `/location-moves/:id` hoặc `/transfers/:id`. `/location-moves/:id/edit` là trang cập nhật riêng, chỉ người tạo có permission create được sửa đơn OPEN; vào trực tiếp URL vẫn kiểm điều kiện. Trang chi tiết/cập nhật có header, breadcrumb, trạng thái, thông tin chung và bảng hàng hóa; chuyển kho tiếp tục xử lý các bước duyệt/xuất/nhận/cất/đóng trong trang chi tiết theo quyền và trạng thái sẵn có. Không thêm API sửa header/dòng TR do backend chưa cung cấp lệnh này. Form chuyển kho giữ payload/key khi retry chưa rõ kết quả; quay về chi tiết chuyển vị trí tải lại dữ liệu mới. Không đổi API, quyền backend hay tồn.

### Menu phân cấp toàn bộ vai trò — 12/11/2026

Theo yêu cầu người dùng, MainLayout gom các sidebar entry đã qua kiểm quyền thành nhóm dropdown cho mọi role, dùng roleNavigation.tsx. Nhóm rỗng tự ẩn; mỗi mục giữ đúng một lần; chức năng chưa phân loại nằm trong Chức năng khác. Owner/Sales/Warehouse giữ liên kết tổng quan, Kế toán ưu tiên mua/đối chiếu, Admin ưu tiên tài khoản/phân quyền. Vai trò tùy chỉnh dùng cùng nhóm từ các quyền đã được phép. Không thêm route hoặc permission. Accordion tự mở nhóm của trang hiện tại, chỉ mở một nhóm; trạng thái mở không dùng lại giữa hai role. warehouseNavigation là wrapper tương thích cho bộ kiểm thử cũ. Kiểm chứng: build đạt, 24 tests điều hướng/menu/quyền/logout/responsive đạt; đã xem menu Owner và Warehouse trên trình duyệt local.

### Thương hiệu Tân Thương — 12/11/2026

Theo yêu cầu người dùng, tên thương hiệu hiển thị WMSD/Ceratile ERP được thay bằng Tân Thương trong config branding, header/logo, đăng nhập, nội dung trang, biểu mẫu in, tiêu đề email và tên tệp CSV. index.html dùng title Tân Thương, description/application-name/Open Graph/Twitter cùng thương hiệu, lang vi và viewport responsive; public/erd.html cũng đổi tên trang. Không đổi tên nghiệp vụ của từng màn. Các định danh đăng nhập/email và khóa localStorage cũ được giữ để tương thích tài khoản/dữ liệu. Build và 11 tests đăng nhập/layout đạt; đã xác minh title và header trên trình duyệt local.

### Responsive tài khoản — 12/11/2026
Danh sách tài khoản bỏ cột kho phân công, chỉ có button Xem và Khoá/Mở khoá; sửa tại chi tiết. Username xuống dòng theo cột cố định. Dưới 768px dùng thẻ có phân trang; các nút điều hướng trên danh sách dùng onClick và icon. Quyền và API giữ theo USER_ACCESS_STATUS trong git_doc của BE.

### Bảng tick phân quyền — 12/11/2026
Thay UX role/quyền trước bằng chọn role phía trên và bảng tick trực tiếp: hàng chức năng, cột Chọn cả nhóm/Xem/Tạo mới/Chỉnh sửa/Quyền khác. Không cần mở nhóm. Dữ liệu và draft tách theo role. Gán nhiều tài khoản mở modal riêng. Hợp đồng quyền BE giữ nguyên.

### Kho và vị trí theo từng kho — 12/11/2026
/warehouses chỉ liệt kê kho. Bấm Xem chi tiết mở /warehouses/:id, tải thông tin kho và danh sách vị trí qua warehouse-locations với warehouseId cố định từ URL; bộ lọc không chuyển sang kho khác. Thêm vị trí từ chi tiết truyền warehouseId để chọn sẵn. Chi tiết vị trí có đường quay lại kho cha. API/quyền giữ nguyên.

### Kho 3D chặng 1 — 12/11/2026
Route /warehouses/:id/design từ chi tiết kho. SVG nhập cạnh chiều dài/góc và Three.js dựng nền/tường/cửa; lưu API PUT warehouse-catalogue/:id/layout với expectedUpdatedAt. Quyền xem/sửa dùng warehouse_location:read/update và scope BE. Đơn vị m, tường hiển thị dày 0,15 m. Chưa có khu vực/ô/pallet. Hợp đồng tại git_doc/docs/10_Kho3D/IMPLEMENTATION.md của BE.

### Bộ vẽ 2D Kho 3D — 12/11/2026
Thêm guide 4 bước, zoom wheel/nút, pan bằng chế độ bàn tay, kéo đỉnh có hoàn tác; kiểm FE hình học và cửa trước bật lưu. Lưu xám khi disabled, màu chữ tương phản trên nền sáng. Không đổi API/schema. Chi tiết tại git_doc/docs/10_Kho3D/IMPLEMENTATION.md của BE.

Kho 3D 12/11: pan bằng chuột phải hoặc Ctrl+kéo trái. Đặt cửa chọn cạnh/vị trí trực tiếp trên bản vẽ với preview; không mặc định tường 1, reset lựa chọn sau thêm. Schema/API giữ nguyên.

18/11/2026 — Tạo/sửa vị trí cho chọn các ô đã lưu của đúng kho qua layoutBinding. Màn chi tiết tra ngược slot.locationId trong bản nháp và bản đã áp dụng; liên kết mở đúng ô theo ?slotId. Danh sách vị trí hiển thị khu vực/ô của bản nháp.


### Kho 3D chặng 2 — 12/11/2026
Tab Khu vực & ô: chức năng riêng theo kho (access_control:update), vẽ vùng chữ nhật xoay, tạo ô local/tính kích thước theo pallet, kéo vùng/ô trong 2D và phản ánh 3D. Lưu bản nháp tách Áp dụng: apply:true trên API layout ghi snapshot khi containment hợp lệ, nháp ngoài kho vẫn lưu được. Vẫn dùng warehouse_location:read/update và scope. Xem STAGE2_ZONES.md trong git_doc của BE. Không tạo tồn hoặc WarehouseLocation từ ô thiết kế.

Kho 3D 12/11 sửa vẽ vùng/ô: canvas có hai nút vẽ rõ ràng; cho draft chưa gán chức năng, apply vẫn chặn. Kéo ô theo hệ tọa độ khu vực, giữ preview sau thả, xác nhận ngay trên canvas qua form thuộc tính. Pointerup tự tính kích thước, không phụ thuộc preview state.

### Quyền chức năng khu vực Kho 3D — 12/11/2026
Permission warehouse_layout_function:update dành cho thêm/sửa/xóa functions[] của layout kho đối với vai trò không phải Chủ cửa hàng. Từ 18/11/2026, FE ZonesPanel và BE layout dùng quyền sửa kho của Chủ cửa hàng cho cả danh mục chức năng; OWNER có phạm vi mọi kho mà không cần phân công. Vai trò khác cần cả hai quyền và đúng kho được phân công; quyền riêng của Admin trong seed giữ nguyên.

## Lưu theo ô kệ ngày 05/12/2026

Ô kệ có địa chỉ kho/kệ/tầng/ô ngang và chứa tối đa một pallet của một lô. Chiều cao sử dụng lấy từ tầng sau khi trừ khoảng nâng. Quy cách lô và số đo thực tế xác định kích thước cả khối gồm đế. BF03 và BF04 dùng vị trí thực của cùng một kho hoặc hai kho. Bản đồ đọc tồn thực theo từng tầng.
