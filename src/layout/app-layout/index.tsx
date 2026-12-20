"use client";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import AppHeader from "@/layout/app-layout/header";
import AppSidebar from "@/layout/app-layout/sidebar";

export default function AdminLayout({
  children, name, open,
}: {
  children: React.ReactNode; name: string; open: boolean;
}) {
  return (
    <SidebarProvider defaultOpen={open}>
      <AppSidebar name={name}/>

      <SidebarInset>
        <AppHeader />

        <div className="topride-shell mx-auto">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
