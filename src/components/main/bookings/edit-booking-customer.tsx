"use client";

import { PencilIcon } from "@/icons";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import CustomerForm from "@/components/main/customers/customer-form";
import { readBookingCustomer } from "@/lib/customers/actions";
import type { CustomerInput, CustomerRow } from "@/lib/customers/schema";

export default function EditBookingCustomer({id, onSaved, compact}: {
  compact?: boolean;
  id: string;
  onSaved?: (values: CustomerInput) => void;
}) {
  const t = useTranslations("bookings");
  const [customer, setCustomer] = useState<CustomerRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  async function open() {
    setFailed(false);
    setLoading(true);
    try {
      const row = await readBookingCustomer(id);
      if (row) setCustomer(row);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  return <>
    <Button type="button" variant="outline" size="sm" onClick={open} disabled={loading} aria-label={loading ? "Загрузка…" : "Редактировать клиента"}>
      {compact && <PencilIcon aria-hidden="true" className="size-4" />}
      {loading ? "Загрузка…" : compact ? (
        <>
          <span className="sm:hidden">{t("customer")}</span>
          <span className="hidden sm:inline">Редактировать клиента</span>
        </>
      ) : "Редактировать клиента"}
    </Button>
    {failed && <span role="alert">Не удалось открыть клиента. Попробуйте ещё раз.</span>}
    {customer && <CustomerForm item={customer} onClose={() => setCustomer(null)} onSaved={values => onSaved?.(values)}/>}
  </>;
}
