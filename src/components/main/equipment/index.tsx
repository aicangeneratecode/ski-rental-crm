"use client";
import ExcelButton from "@/components/main/excel-button";
import {Link} from "@/i18n/navigation";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlusIcon, BoxIcon } from "@/icons";
import { categories, statuses, getTariff } from "@/lib/equipment/tariffs";
import type { EquipmentRow } from "@/lib/equipment/types";
import { sortEquipmentRows, toggleEquipmentSort, type EquipmentSort, type EquipmentSortKey } from "@/lib/equipment/sort";
import EquipmentForm from "./equipment-form";
import EquipmentTable from "./equipment-table";
import EquipmentDetails from "./equipment-details";
import SelectField from "./select-field";
interface EquipmentCatalogProps {
  rows: EquipmentRow[]; stock:{code:string;free:number;limit:number}[];
  readOnly: boolean;
  initialSelectedId?: string;
  tariffRates: Record<string, number | null>;
}
export default function EquipmentCatalog({
  rows,stock,
  readOnly,
  initialSelectedId,
  tariffRates,
}: EquipmentCatalogProps) {
  const excel = useTranslations("excel");
  const d=useTranslations("dashboard");
  const t = useTranslations("inventory");
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId && rows.some(r=>r.id===initialSelectedId)?initialSelectedId:null);
const selectedItem = rows.find((row) => row.id === selectedId);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("active");
  const [editing, setEditing] = useState<EquipmentRow | "new" | null>(null);
  const [saved, setSaved] = useState(false);
  const [sort, setSort] = useState<EquipmentSort>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const visible = useMemo(() => rows.filter((row) => {
    const matchesStatus =
      status === "all" ||
      (status === "active" ? row.status !== "ARCHIVED" : row.status === status);
    const matchesCategory =
      category === "all" || getTariff(row.tariff)?.category === category;
    const text = [row.code, row.name, row.size, t(`tariffs.${row.tariff}`)]
      .join(" ")
      .toLocaleLowerCase("ru");
    return (
      matchesStatus &&
      matchesCategory &&
      text.includes(query.trim().toLocaleLowerCase("ru"))
    );
  }),[rows,status,category,query,t]);
  const ordered = useMemo(() => sortEquipmentRows(visible, sort, {
    tariff: (code) => t(`tariffs.${code}`),
    status: (value) => t(`statuses.${value}`),
  }),[visible,sort,t]);
  const totalPages = Math.max(1, Math.ceil(ordered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = ordered.slice((currentPage-1)*pageSize,currentPage*pageSize);
  function changeSort(key:EquipmentSortKey) {
    setSort(current=>toggleEquipmentSort(current,key));
    setPage(1);
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>{t("title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <ExcelButton filename="equipment" disabled={!ordered.length} sheets={() => [{
            title: excel("equipment"),
            headers: excel.raw("equipmentCols"),
            rows: ordered.map(row => {
              const group = getTariff(row.tariff)?.category;
              return [
                row.code, row.name, row.size, group ? t(`categories.${group}`) : "",
                t(`tariffs.${row.tariff}`), row.dailyRate, t(`statuses.${row.status}`),
                row.bookings.length, row.notes,
              ];
            }),
          }]} />
          <Button
            size="sm"
            disabled={readOnly}
            onClick={() => {
              setSaved(false);
              setEditing("new");
            }}
          >
            <PlusIcon />
            {t("add")}
          </Button>
        </div>
      </div>
      {readOnly && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {t("readOnly")}
        </p>
      )}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {statuses.map((value) => (
          <button type="button" aria-pressed={status===value} onClick={()=>{setStatus(status===value?"active":value);setPage(1)}}
            key={value}
            className="topride-kpi min-w-0 rounded-2xl border bg-surface p-3 text-start hover:border-brand-500 aria-pressed:ring-1 aria-pressed:ring-brand-500 sm:p-4"
          >
            <p className="flex items-center gap-1 text-xs text-gray-500 sm:gap-2 sm:text-sm dark:text-gray-400">
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${value === "READY" ? "bg-emerald-500" : value === "MAINTENANCE" ? "bg-amber-500" : "bg-gray-400"}`} />
              {t(`statuses.${value}`)}
            </p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-gray-900 dark:text-white">
              {rows.filter((row) => row.status === value).length}
            </p>
          </button>
        ))}
      </div>
      <section className="topride-surface rounded-2xl border p-3 sm:p-4">
        <div className="flex flex-wrap justify-between gap-2"><h2 className="text-sm font-semibold">{d("stock")}</h2><Link href="/settings?limits=1" className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400">{d("limits")} →</Link></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-6">{stock.map(item=>
          <div key={item.code} className="min-w-0">
            <div className="flex flex-wrap justify-between gap-1 text-xs"><span>{t("tariffs."+item.code)}</span><span className="text-gray-500">{d("available",{free:item.free,limit:item.limit})}</span></div>
            <div className="mt-2 h-1 rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full bg-brand-500" style={{width:(item.limit?item.free/item.limit*100:0)+"%"}}/></div>
          </div>)}</div>
      </section>
      {saved && (
        <p role="status" className="text-sm text-brand-600 dark:text-brand-300">
          {t("saved")}
        </p>
      )}
      <section className="topride-surface overflow-hidden rounded-2xl border">
        <div className="grid min-w-0 gap-3 border-b border-gray-200 p-3 sm:p-4 md:grid-cols-3 dark:border-gray-800">
          <Input
            aria-label={t("search")}
            placeholder={t("search")}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); }}
          />
          <SelectField
            label={t("categoryFilter")}
            value={category}
            onChange={(value)=>{setCategory(value);setPage(1)}}
            options={[
              { value: "all", label: t("allCategories") },
              ...categories.map((value) => ({
                value,
                label: t(`categories.${value}`),
              })),
            ]}
          />
          <SelectField
            label={t("statusFilter")}
            value={status}
            onChange={(value)=>{setStatus(value);setPage(1)}}
            options={[
              { value: "active", label: t("activeOnly") },
              { value: "all", label: t("allStatuses") },
              ...statuses.map((value) => ({
                value,
                label: t(`statuses.${value}`),
              })),
            ]}
          />
        </div>
        {visible.length ? (
          <EquipmentTable
          rows={pageRows}
          sort={sort}
          onSort={changeSort}
          onView={(item) => setSelectedId(item.id)}
          onEdit={(item) => {
            setSaved(false);
            setEditing(item);
          }}
          readOnly={readOnly}
        />
        ) : (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <BoxIcon className="size-10 text-gray-400" />
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
              {t(rows.length ? "noMatches" : "empty")}
            </h2>
            <p className="max-w-lg text-sm text-gray-500 dark:text-gray-400">
              {t(rows.length ? "filterHint" : "emptyHint")}
            </p>
            {!!rows.length && (
              <Button
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                  setStatus("all");
                  setPage(1);
                }}
              >
                {t("reset")}
              </Button>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-3 dark:border-gray-800">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t("shown", { count: visible.length, total: rows.length })}
            {" · "}{t("pageOf",{page:currentPage,total:totalPages})}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              {t("perPage")}
              <select value={pageSize} onChange={event=>{setPageSize(Number(event.target.value));setPage(1)}}
                className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-800">
                {[20,50,100].map(value=><option value={value} key={value}>{value}</option>)}
              </select>
            </label>
            <Button type="button" variant="outline" size="sm" disabled={currentPage<=1} onClick={()=>setPage(v=>Math.max(1,v-1))}>{t("previousPage")}</Button>
            <Button type="button" variant="outline" size="sm" disabled={currentPage>=totalPages} onClick={()=>setPage(v=>Math.min(totalPages,v+1))}>{t("nextPage")}</Button>
          </div>
        </div>
      </section>
      {selectedItem && (
        <EquipmentDetails
          key={selectedItem.id}
          item={selectedItem}
          readOnly={readOnly}
          onClose={() => setSelectedId(null)}
          onEdit={() => {
            if (readOnly) return;
            setSaved(false);
            setEditing(selectedItem);
            setSelectedId(null);
          }}
        />
      )}
      {editing && (
        <EquipmentForm
          key={editing === "new" ? "new" : `${editing.id}-${editing.version}`}
          item={editing === "new" ? undefined : editing}
          tariffRates={tariffRates}
          onClose={() => setEditing(null)}
          onSaved={() => setSaved(true)}
        />
      )}
    </div>
  );
}
