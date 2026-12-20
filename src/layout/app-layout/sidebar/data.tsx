import {
  InboxIcon,
  BoxIcon,
  BarChartIcon,
  CalendarIcon, TaskIcon,
  LayoutGridIcon,
  GearIcon,
  UsersIcon,
} from "@/icons";
import type { NavItem } from "./types";
export const navItems: NavItem[] = [
  { key: "today", path: "/", icon: <LayoutGridIcon className="size-6" /> },
  { key: "inquiries", path: "/inquiries", icon: <InboxIcon className="size-6" /> },
  {
    key: "bookings",
    path: "/bookings",
    icon: <TaskIcon className="size-6" />,
  },
  {
    key: "calendar",
    path: "/calendar",
    icon: <CalendarIcon className="size-6" />,
  },
  {
    key: "equipment",
    path: "/equipment",
    icon: <BoxIcon className="size-6" />,
  },
  {
    key: "customers",
    path: "/customers",
    icon: <UsersIcon className="size-6" />,
  },
];
export const othersItems: NavItem[] = [
  {
    key: "reports",
    path: "/reports",
    icon: <BarChartIcon className="size-6" />,
  },
  {
    key: "settings",
    path: "/settings",
    icon: <GearIcon className="size-6" />,
  },
];

export const supportItems: NavItem[] = [];
