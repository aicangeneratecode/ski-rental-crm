"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import CustomerForm from "@/components/main/customers/customer-form";
import { readBookingCustomer } from "@/lib/customers/actions";
import type { CustomerInput, CustomerRow } from "@/lib/customers/schema";

export default function EditBookingCustomer({id, onSaved}: {
  id: string;
  onSaved?: (values: CustomerInput) => void;
}) {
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
    <Button type="button" variant="outline" size="sm" onClick={open} disabled={loading}>
      {loading ? "Загрузка…" : "Редактировать клиента"}
    </Button>
    {failed && <span role="alert">Не удалось открыть клиента. Попробуйте ещё раз.</span>}
    {customer && <CustomerForm item={customer} onClose={() => setCustomer(null)} onSaved={values => onSaved?.(values)}/>}
  </>;
}
