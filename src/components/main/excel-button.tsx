"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { DownloadIcon } from "@/icons";
import { workbook, type Sheet } from "@/lib/reports/xlsx";

type Props = {
  filename: string;
  disabled?: boolean;
  sheets: () => Sheet[];
};

export default function ExcelButton({ filename, disabled, sheets }: Props) {
  const t = useTranslations("excel");
  function download() {
    const url = URL.createObjectURL(workbook(sheets()));
    const link = document.createElement("a");
    link.href = url;
    link.download = "TopRide-" + filename + ".xlsx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={disabled}
      onClick={download}
    >
      <DownloadIcon aria-hidden="true" />
      {t("download")}
    </Button>
  );
}
