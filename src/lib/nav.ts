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
    ],
  },
  {
    title: "Vận hành",
    items: [
      {
        href: "/staff",
        label: "Nhân viên",
        icon: UserCog,
        permission: "staff.view",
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
    ],
  },
  {
    title: "Hệ thống",
    items: [
      {
        href: "/settings",
        label: "Cài đặt",
        icon: Settings,
        permission: "settings.edit",
      },
    ],
  },
];
