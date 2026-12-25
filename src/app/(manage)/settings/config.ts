/**
 * Khai báo các bảng danh mục mà trang Cài đặt được phép sửa.
 *
 * Một component dùng chung cho mọi danh mục nghĩa là tên bảng đi từ trình
 * duyệt lên server. Không bao giờ tin con số đó: server tra đúng danh sách
 * này rồi mới đụng tới CSDL, nên người dùng không thể trỏ sang bảng khác.
 *
 * File này không phải "use server": nó export hằng số, và file "use server"
 * chỉ được export hàm async.
 */

export type LookupSpec = {
  label: string;
  hint: string;
  /** Cột đánh thứ tự hiển thị. */
  sort: boolean;
  /** Có cột bật/tắt hay không. Không có thì chỉ xoá được. */
  active: boolean;
  /** Cột phụ riêng của bảng. */
  extra?: "multiplier" | "group" | "description";
};

export const LOOKUPS = {
  channels: {
    label: "Kênh kết nối",
    hint: "Khách biết tới studio qua đâu: Facebook, Zalo, hotline…",
    sort: true,
    active: true,
  },
  customer_sources: {
    label: "Nguồn khách",
    hint: "Vì sao khách tìm tới: quảng cáo, giới thiệu, khách cũ…",
    sort: true,
    active: true,
  },
  order_categories: {
    label: "Loại đơn",
    hint: "Phân loại đơn chụp: cưới, kỷ yếu, sự kiện…",
    sort: true,
    active: true,
  },
  product_groups: {
    label: "Nhóm sản phẩm",
    hint: "Gom sản phẩm và dịch vụ theo nhóm cho dễ tìm.",
    sort: true,
    active: false,
  },
  departments: {
    label: "Bộ phận",
    hint: "Các bộ phận trong studio.",
    sort: false,
    active: true,
    extra: "description",
  },
  staff_levels: {
    label: "Cấp bậc nhân viên",
    hint: "Hệ số nhân vào hoa hồng. Đổi hệ số chỉ ảnh hưởng đơn mở sau đó.",
    sort: true,
    active: false,
    extra: "multiplier",
  },
  expense_groups: {
    label: "Nhóm chi phí",
    hint: "Nhóm lớn của các khoản chi.",
    sort: true,
    active: false,
  },
  expense_categories: {
    label: "Danh mục chi phí",
    hint: "Khoản mục chi tiết, nằm trong một nhóm chi phí.",
    sort: true,
    active: false,
    extra: "group",
  },
  order_statuses: {
    label: "Trạng thái đơn",
    hint: "Các bước xử lý đơn: mới tiếp nhận, đã cọc, chờ chụp…",
    sort: true,
    active: true,
  },
} as const satisfies Record<string, LookupSpec>;

export type LookupTable = keyof typeof LOOKUPS;

export function isLookupTable(value: string): value is LookupTable {
  return Object.prototype.hasOwnProperty.call(LOOKUPS, value);
}

/**
 * Nơi nào đang trỏ tới từng danh mục.
 *
 * Mọi khoá ngoại ở đây đều là ON DELETE SET NULL, nghĩa là xoá một mục không
 * bị chặn mà lặng lẽ gỡ nó khỏi các bản ghi đang dùng. Vì vậy trước khi xoá
 * phải đếm và nói rõ cho người dùng biết.
 */
export const LOOKUP_USAGE: Record<
  LookupTable,
  { table: string; column: string; label: string }[]
> = {
  channels: [
    { table: "customers", column: "channel_id", label: "khách" },
    { table: "orders", column: "channel_id", label: "đơn" },
    { table: "campaigns", column: "channel_id", label: "chiến dịch" },
  ],
  customer_sources: [
    { table: "customers", column: "source_id", label: "khách" },
    { table: "orders", column: "source_id", label: "đơn" },
  ],
  order_categories: [{ table: "orders", column: "category_id", label: "đơn" }],
  product_groups: [{ table: "products", column: "group_id", label: "sản phẩm" }],
  departments: [{ table: "staff", column: "department_id", label: "nhân viên" }],
  staff_levels: [{ table: "staff", column: "level_id", label: "nhân viên" }],
  expense_groups: [
    { table: "expense_categories", column: "group_id", label: "danh mục chi phí" },
    { table: "expenses", column: "group_id", label: "khoản chi" },
  ],
  expense_categories: [{ table: "expenses", column: "category_id", label: "khoản chi" }],
  order_statuses: [{ table: "orders", column: "status_id", label: "đơn" }],
};

/** Nhóm quyền để bày thành bảng cho dễ đọc, kèm tên tiếng Việt. */
export const PERMISSION_GROUPS: { title: string; items: [string, string][] }[] = [
  {
    title: "Tổng quan",
    items: [
      ["dashboard.view", "Xem trang chủ"],
      ["calendar.view", "Xem lịch làm việc"],
      ["settings.edit", "Sửa cài đặt và danh mục"],
    ],
  },
  {
    title: "Khách hàng",
    items: [
      ["customers.view", "Xem khách hàng"],
      ["customers.create", "Thêm khách"],
      ["customers.edit", "Sửa khách"],
      ["customers.delete", "Xoá khách"],
    ],
  },
  {
    title: "Đơn hàng",
    items: [
      ["orders.view", "Xem đơn"],
      ["orders.create", "Mở đơn"],
      ["orders.edit", "Sửa đơn"],
      ["orders.status", "Đổi trạng thái đơn"],
      ["orders.delete", "Xoá đơn"],
      ["orders.payment.create", "Thu tiền của đơn"],
      ["orders.payment.delete", "Xoá khoản đã thu"],
    ],
  },
  {
    title: "Sản phẩm",
    items: [
      ["products.create", "Thêm sản phẩm"],
      ["products.edit", "Sửa sản phẩm"],
      ["products.delete", "Xoá sản phẩm"],
    ],
  },
  {
    title: "Nhân viên",
    items: [
      ["staff.view", "Xem danh sách nhân viên"],
      ["staff.create", "Thêm nhân viên"],
      ["staff.edit", "Sửa nhân viên"],
      ["staff.delete", "Xoá nhân viên"],
    ],
  },
  {
    title: "Ví cá nhân",
    items: [
      ["wallet", "Dùng ví của mình"],
      ["wallet.approve", "Duyệt tiền người khác chuyển cho mình"],
      ["wallet.staff_wallets", "Xem ví của mọi nhân viên"],
    ],
  },
  {
    title: "Quỹ cửa hàng",
    items: [
      ["wallet.company", "Xem quỹ cửa hàng"],
      ["wallet.company.create", "Tạo giao dịch quỹ"],
      ["wallet.company.edit", "Sửa giao dịch quỹ"],
      ["wallet.company.delete", "Xoá giao dịch quỹ"],
      ["wallet.company.approve", "Duyệt giao dịch quỹ"],
      ["wallet.company.deposit", "Nạp tiền vào quỹ"],
      ["wallet.company.withdraw", "Quỹ chi cho nhân viên"],
      ["wallet.company.profit_withdraw", "Rút lợi nhuận"],
    ],
  },
  {
    title: "Tài liệu & thông báo",
    items: [
      ["documents.view", "Xem tài liệu dùng chung"],
      ["documents.edit", "Thêm, sửa, xoá tài liệu"],
      ["announcements.edit", "Đăng thông báo nội bộ"],
    ],
  },
  {
    title: "Chấm công & lương",
    items: [
      ["attendance.view", "Xem công của mọi người"],
      ["attendance.edit", "Chấm công"],
      ["payroll.view", "Xem bảng lương toàn studio"],
      ["payroll.edit", "Tính và sửa bảng lương"],
      ["payroll.approve", "Chốt và mở lại kỳ lương"],
    ],
  },
  {
    title: "Công việc",
    items: [
      ["tasks.view", "Xem việc của mọi người"],
      ["tasks.create", "Giao việc"],
      ["tasks.edit", "Sửa và xoá việc"],
    ],
  },
  {
    title: "Trang phục",
    items: [
      ["wardrobe.view", "Xem lịch sử mượn trả"],
      ["wardrobe.rent", "Cho thuê và nhận lại đồ"],
      ["wardrobe.edit", "Thêm, sửa, thanh lý bộ đồ"],
    ],
  },
  {
    title: "Chi phí",
    items: [
      ["expenses.view", "Xem chi phí"],
      ["expenses.create", "Ghi khoản chi"],
      ["expenses.edit", "Sửa khoản chi"],
      ["expenses.approve", "Duyệt khoản chi"],
      ["expenses.delete", "Xoá khoản chi"],
    ],
  },
  {
    title: "Báo cáo tài chính",
    items: [
      ["finance.view", "Xem báo cáo tài chính"],
      ["finance.edit", "Nhập và sửa số liệu tài chính"],
    ],
  },
  {
    title: "Khác",
    items: [["campaigns.edit", "Quản lý chiến dịch quảng cáo"]],
  },
];

export const ALL_PERMISSIONS: string[] = PERMISSION_GROUPS.flatMap((g) =>
  g.items.map(([key]) => key),
);
