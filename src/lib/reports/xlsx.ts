export type Sheet = {
  title: string;
  headers: string[];
  rows: (string | number | null)[][];
};

const encoder = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let i = 0; i < 8; i++) {
    value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return value;
});

// XLSX is a ZIP of XML parts. Store entries uncompressed for synchronous mobile downloads.
function archive(files: Record<string, string>) {
  const parts: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;
  for (const [path, xml] of Object.entries(files)) {
    const name = encoder.encode(path);
    const bytes = encoder.encode(xml);
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true); // 1980-01-01
    local.setUint32(14, ~crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
    entry.setUint32(42, offset, true);
    directory.push(entry, name);
    parts.push(local, name, bytes);
    directorySize += entry.byteLength + name.length;
    offset += local.byteLength + name.length + bytes.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, directory.length / 2, true);
  end.setUint16(10, directory.length / 2, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageNs = "http://schemas.openxmlformats.org/package/2006";
const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml";

function escapeXml(value: string) {
  return value
    .toWellFormed()
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/_x[0-9a-f]{4}_/gi, (match) => "_x005F" + match)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function worksheet({ headers, rows }: Sheet) {
  const widths = headers.map((header) => Math.max(16, header.length + 6));
  const body = [headers, ...rows].map((row, i) => {
    const cells = row.map((value, j) => {
      if (value === null) return "<c/>";
      widths[j] = Math.min(54, Math.max(widths[j], String(value).length + 4));
      if (typeof value === "number") return `<c><v>${value}</v></c>`;
      // Inline strings preserve leading zeros and never execute as formulas.
      return `<c t="inlineStr" s="${i === 0 ? 1 : 0}"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    });
    return `<row r="${i + 1}" ht="${i ? 19 : 26}" customHeight="1">${cells.join("")}</row>`;
  });
  const cols = widths.map(
    (width, i) =>
      `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`,
  );
  return `<worksheet xmlns="${main}">
    <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    <cols>${cols.join("")}</cols><sheetData>${body.join("")}</sheetData>
    <autoFilter ref="A1:${String.fromCharCode(64 + headers.length)}${rows.length + 1}"/>
  </worksheet>`;
}

export function workbook(sheets: Sheet[]) {
  const files: Record<string, string> = {
    "_rels/.rels": `<Relationships xmlns="${packageNs}/relationships"><Relationship Id="book" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/styles.xml": `<styleSheet xmlns="${main}">
      <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
      <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFAC4916"/></patternFill></fill></fills>
      <borders count="1"><border/></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="2"><xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf xfId="0" numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    </styleSheet>`,
  };
  const types = ["workbook", "styles"].map(
    (key) =>
      `<Override PartName="/xl/${key}.xml" ContentType="${mime}.${key === "workbook" ? "sheet.main" : key}+xml"/>`,
  );
  const links = [
    `<Relationship Id="styles" Type="${rel}/styles" Target="styles.xml"/>`,
  ];
  const tabs = sheets.map((sheet, i) => {
    const path = `worksheets/sheet${i + 1}.xml`;
    files["xl/" + path] = worksheet(sheet);
    types.push(
      `<Override PartName="/xl/${path}" ContentType="${mime}.worksheet+xml"/>`,
    );
    links.push(
      `<Relationship Id="s${i}" Type="${rel}/worksheet" Target="${path}"/>`,
    );
    return `<sheet name="${escapeXml(sheet.title)}" sheetId="${i + 1}" r:id="s${i}"/>`;
  });
  files["[Content_Types].xml"] =
    `<Types xmlns="${packageNs}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${types.join("")}</Types>`;
  files["xl/workbook.xml"] =
    `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${tabs.join("")}</sheets></workbook>`;
  files["xl/_rels/workbook.xml.rels"] =
    `<Relationships xmlns="${packageNs}/relationships">${links.join("")}</Relationships>`;
  return archive(files);
}
