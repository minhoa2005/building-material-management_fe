# Hướng dẫn agent FE

Trước khi phân tích, lập kế hoạch hoặc sửa frontend, hãy đọc đầy đủ [context.md](context.md) trong thư mục này. Dùng các quy tắc nghiệp vụ chung và thẻ UC liên quan làm căn cứ triển khai. Context mô tả cả phần đã có lẫn phần đề xuất, vì vậy hãy đối chiếu với source code hiện tại trước khi kết luận hoặc thay đổi.

Khi thay đổi API, quyền, dữ liệu hoặc nghiệp vụ có liên quan backend, hãy đọc thêm [context BE](../be/context.md) và giữ contract FE–BE nhất quán. Bảo toàn vai trò, phạm vi kho, version, bằng chứng và các mốc chứng từ. UI chỉ hỗ trợ kiểm soát quyền; backend vẫn chịu trách nhiệm quyết định quyền thực thi.

Không tự commit.

