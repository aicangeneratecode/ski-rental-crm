"use client";
import {PencilIcon} from "@/icons";
import EquipmentMobileList from "./equipment-mobile-list";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { flexRender, useTable, type ColumnDef } from "@tanstack/react-table";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import DeleteRecordButton from "@/components/common/delete-record-button";
import { formatRsd } from "@/lib/equipment/tariffs";
import type { EquipmentRow } from "@/lib/equipment/types";
import type { EquipmentSort, EquipmentSortKey } from "@/lib/equipment/sort";
interface EquipmentTableProps {
  rows: EquipmentRow[];
  onEdit: (item: EquipmentRow) => void;
  onView: (item: EquipmentRow) => void;
  readOnly: boolean;
  sort: EquipmentSort;
  onSort: (key: EquipmentSortKey) => void;
}
export default function EquipmentTable({
  rows,
  onEdit,
  onView,
  readOnly,
  sort,
  onSort,
}: EquipmentTableProps) {
  const d=useTranslations("dashboard");
  const t = useTranslations("inventory");
  const profileT = useTranslations("equipmentProfile");
  const sortableColumns: readonly string[] = [
    "name",
    "tariff",
    "size",
    "dailyRate",
    "status",
  ];
  const columns = useMemo<ColumnDef<Record<string, never>, EquipmentRow>[]>(
    () => [
      { accessorKey: "code", header: "№" },
      { accessorKey: "name", header: d("model") },
      { accessorKey: "size", header: d("size") },
      {
        accessorKey: "tariff",
        header: t("fields.tariff"),
        cell: (info) => t(`tariffs.${info.row.original.tariff}`),
      },
      {
        accessorKey: "dailyRate",
        header: t("rateColumn"),
        cell: (info) => formatRsd(info.row.original.dailyRate),
      },
      {
        accessorKey: "status",
        header: t("fields.status"),
        cell: (info) => (
          <div><span
            className={
              info.row.original.status === "READY"
                ? "text-emerald-700 dark:text-emerald-300"
                : "text-gray-600 dark:text-gray-300"
            }
          >
            {t(`statuses.${info.row.original.status}`)}
          </span>
          {info.row.original.availableToday&&<span className="block text-xs text-gray-500">{d(info.row.original.availableToday)}</span>}</div>
        ),
      },
      {
        id: "actions",
        header: t("actions"),
        cell: (info) => (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onView(info.row.original)}
              aria-label={`${profileT("open")} ${info.row.original.code}`}
            >
              {profileT("open")}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title={t("edit")}
              disabled={readOnly}
              onClick={() => onEdit(info.row.original)}
              aria-label={`${t("edit")} ${info.row.original.code}`}
            >
              <PencilIcon/>
            </Button>
            <DeleteRecordButton
              kind="equipment"
              id={info.row.original.id}
              version={info.row.original.version}
              label={`${info.row.original.code} · ${info.row.original.name}`}
              disabled={readOnly}
            />
          </div>
        ),
      },
    ],
    [d,t, profileT, onEdit, onView, readOnly],
  );
  const table = useTable({
    features: {},
    data: rows,
    columns,
  });
  return (
    <>
      <EquipmentMobileList
        rows={rows}
        onEdit={onEdit}
        onView={onView}
        readOnly={readOnly}
        sort={sort}
        onSort={onSort}
      />
      <div className="topride-data-table hidden lg:block">
        <Table className="w-full">
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableCell
                    isHeader
                    key={header.id}
                    aria-sort={
                      sort?.key === header.column.id
                        ? sort.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="border-b border-gray-200 px-2 py-3 text-start text-xs font-medium text-gray-500 dark:border-gray-800 dark:text-gray-400"
                  >
                    {sortableColumns.includes(header.column.id) ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSort(header.column.id as EquipmentSortKey)
                        }
                        aria-label={t("sortByColumn", {
                          column:
                            typeof header.column.columnDef.header === "string"
                              ? header.column.columnDef.header
                              : header.column.id,
                        })}
                        className={`inline-flex min-h-8 items-center gap-2 rounded-lg px-1.5 text-start font-semibold transition-colors hover:bg-gray-100 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:hover:bg-gray-800 dark:hover:text-brand-300 ${sort?.key === header.column.id ? "text-brand-700 dark:text-brand-300" : ""}`}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                        <span
                          aria-hidden="true"
                          className={
                            sort?.key === header.column.id
                              ? "text-brand-600 dark:text-brand-400"
                              : "text-gray-400"
                          }
                        >
                          {sort?.key === header.column.id
                            ? sort.direction === "asc"
                              ? "↑"
                              : "↓"
                            : "↕"}
                        </span>
                      </button>
                    ) : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                className="border-b border-gray-100 last:border-0 dark:border-gray-800"
              >
                {row.getAllCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className="px-2 py-3 text-sm text-gray-800 dark:text-gray-200"
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
