import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  CalendarDays,
  Package,
  UserCog,
  Wallet,
  Receipt,
  Settings,
  Shirt,
  ListChecks,
  CalendarCheck,
  BadgeDollarSign,
  BarChart3,
  Images,
  FileText,
  Megaphone,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Quyền tối thiểu để thấy mục này. null = ai đăng nhập cũng thấy. */
  permission: string | null;
};

export type NavGroup = {
  /** null = không có tiêu đề nhóm */
  title: string | null;
  items: NavItem[];
};

export const NAV: NavGroup[] = [
  {
    title: null,
    items: [
      {
        href: "/",
        label: "Trang chủ",
        icon: LayoutDashboard,
        // Đây là trang đích sau khi đăng nhập, giấu link đi thì ai cũng rơi
        // vào một trang không có trong menu. Số liệu trên đó đều đã bị RLS
        // lọc theo quyền của từng người.
        permission: null,
      },
    ],
  },
  {
    title: "Kinh doanh",
    items: [
      {
        href: "/orders",
        label: "Đơn hàng",
        icon: ShoppingCart,
        permission: "orders.view",
      },
      {
        href: "/customers",
        label: "Khách hàng",
        icon: Users,
        permission: "customers.view",
      },
    ],
  },
  {
    title: "Sản xuất",
    items: [
      {
        href: "/calendar",
        label: "Lịch làm việc",
        icon: CalendarDays,
        permission: "calendar.view",
      },
      {
        href: "/products",
        label: "Sản phẩm & Dịch vụ",
        icon: Package,
        permission: null,
      },
      {
        href: "/delivery",
        label: "Giao ảnh",
        icon: Images,
        // Album bám theo quyền đọc đơn, nên không cần quyền riêng ở menu.
        permission: "orders.view",
      },
      {
        href: "/wardrobe",
        label: "Trang phục",
        icon: Shirt,
        // Ai cũng cần biết còn bộ nào trống để tư vấn khách; policy
        // wardrobe_items_select cũng chỉ lọc theo chi nhánh chứ không đòi quyền.
        permission: null,
      },
    ],
  },
  {
    title: "Vận hành",
    items: [
      {
        href: "/tasks",
        label: "Công việc",
        icon: ListChecks,
        // Ai cũng có thể được giao việc, nên ai cũng cần vào được; policy
        // tasks_select lo phần chỉ cho thấy việc của mình.
        permission: null,
      },
      {
        href: "/staff",
        label: "Nhân viên",
        icon: UserCog,
        permission: "staff.view",
      },
      {
        href: "/attendance",
        label: "Chấm công",
        icon: CalendarCheck,
        // Ai cũng xem được công của chính mình.
        permission: null,
      },
      {
        href: "/payroll",
        label: "Bảng lương",
        icon: BadgeDollarSign,
        // Ai cũng xem được dòng lương của chính mình; policy payroll_lines_select
        // mới là chỗ chặn không cho xem lương người khác.
        permission: null,
      },
    ],
  },
  {
    title: "Tài chính",
    items: [
      { href: "/wallet", label: "Ví", icon: Wallet, permission: "wallet" },
      {
        href: "/expenses",
        label: "Chi phí",
        icon: Receipt,
        permission: "expenses.view",
      },
      {
        href: "/finance",
        label: "Báo cáo tài chính",
        icon: BarChart3,
        permission: "finance.view",
      },
    ],
  },
  {
    title: "Hệ thống",
    items: [
      {
        href: "/notices",
        label: "Thông báo",
        icon: Megaphone,
        // Bảng tin chung, ai đăng nhập cũng đọc được.
        permission: null,
      },
      {
        href: "/documents",
        label: "Tài liệu",
        icon: FileText,
        permission: "documents.view",
      },
      {
        href: "/settings",
        label: "Cài đặt",
        icon: Settings,
        permission: "settings.edit",
      },
    ],
  },
];
