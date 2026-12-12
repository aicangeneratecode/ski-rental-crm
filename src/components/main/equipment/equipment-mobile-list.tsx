"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import DeleteRecordButton from "@/components/common/delete-record-button";
import { formatRsd } from "@/lib/equipment/tariffs";
import type { EquipmentRow } from "@/lib/equipment/types";
import type { EquipmentSort, EquipmentSortKey } from "@/lib/equipment/sort";
interface Props {
  rows: EquipmentRow[];
  onEdit: (item: EquipmentRow) => void;
  onView: (item: EquipmentRow) => void;
  readOnly: boolean;
  sort: EquipmentSort;
  onSort: (key: EquipmentSortKey) => void;
}
const sortKeys = ["name", "size", "tariff", "dailyRate", "status"] as const;
export default function EquipmentMobileList({
  rows,
  onEdit,
  onView,
  readOnly,
  sort,
  onSort,
}: Props) {
  const d=useTranslations("dashboard");
  const t = useTranslations("inventory");
  const profileT = useTranslations("equipmentProfile");
  return (
    <div className="grid gap-3 p-3 sm:grid-cols-2 lg:hidden">
      <div className="flex items-center gap-2 sm:col-span-2">
        <select className="min-w-0 flex-1 border-divider" aria-label={d("sort")} value={sort?.key??""} onChange={e=>onSort(e.target.value as EquipmentSortKey)}>
          <option value="" disabled>{d("sort")}</option>
          {sortKeys.map(key=><option key={key} value={key}>{key==="dailyRate"?t("rateColumn"):t("fields."+key)}</option>)}
        </select>
        <Button variant="outline" disabled={!sort} aria-label={d("direction")} onClick={()=>sort&&onSort(sort.key)}>{sort?.direction==="desc"?"↓":"↑"}</Button>
      </div>
      {rows.map((item) => (
        <article
          key={item.id}
          className="rounded-xl border border-gray-200 p-3 dark:border-gray-700"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              #{item.code}
            </span>
            <span className="text-xs font-semibold text-brand-700 dark:text-brand-300">
              {t(`statuses.${item.status}`)}
            </span>
          </div>
          <h3 className="mt-2 font-semibold break-words text-gray-900 dark:text-white">
            {item.name}
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {item.size || "—"} · {t(`tariffs.${item.tariff}`)}
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400">
                {t("rateColumn")}
              </dt>
              <dd className="mt-1 font-semibold">
                {formatRsd(item.dailyRate)}
              </dd>
            </div>
          {item.availableToday&&<div><dt className="text-xs text-gray-500">{d("today")}</dt><dd className="mt-1 font-medium">{d(item.availableToday)}</dd></div>}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2 border-t border-gray-100 pt-3 dark:border-gray-800">
            <Button
              type="button"
              variant="outline"
              className="min-w-0 flex-1 px-2"
              onClick={() => onView(item)}
            >
              {profileT("open")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-w-0 flex-1 px-2"
              disabled={readOnly}
              onClick={() => onEdit(item)}
            >
              {t("edit")}
            </Button>
            <DeleteRecordButton
              kind="equipment"
              id={item.id}
              version={item.version}
              label={`${item.code} · ${item.name}`}
              disabled={readOnly}
            />
          </div>
        </article>
      ))}
    </div>
  );
}
