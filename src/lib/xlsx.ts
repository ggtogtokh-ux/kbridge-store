/**
 * Tiny .xlsx writer (no dependency). Opens in Excel and Google Sheets.
 * A cell is text, a number, null, or a formula with its already computed value.
 */
export type Cell = string | number | null | { f: string; v: number } | { plain: number }; // plain: no rounding in the display (1.5)
export type Sheet = { name: string; widths?: number[]; rows: Cell[][]; /** last row is a bold total */ total?: boolean };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

export function colName(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function sheetXml(s: Sheet): string {
  const last = s.rows.length - 1;
  const rows = s.rows.map((r, ri) => {
    const bold = ri === 0 || (s.total && ri === last);
    const cells = r.map((c, ci) => {
      const ref = `${colName(ci)}${ri + 1}`;
      if (c === null || c === '') return bold ? `<c r="${ref}" s="1"/>` : '';
      if (typeof c === 'string') return `<c r="${ref}" t="inlineStr"${bold ? ' s="1"' : ''}><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
      if (typeof c === 'object' && 'plain' in c) return `<c r="${ref}"><v>${c.plain}</v></c>`;
      const st = ` s="${bold ? 3 : 2}"`;
      return typeof c === 'number' ? `<c r="${ref}"${st}><v>${c}</v></c>` : `<c r="${ref}"${st}><f>${esc(c.f)}</f><v>${c.v}</v></c>`;
    }).join('');
    return `<row r="${ri + 1}">${cells}</row>`;
  }).join('');
  const cols = s.widths ? `<cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${rows}</sheetData></worksheet>`;
}

const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** Uncompressed ZIP container. */
function zip(files: [string, string][]): Blob {
  const te = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [], central: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  const head = (sig: number, central_: boolean, name: Uint8Array, data: Uint8Array, crc: number, at: number) => {
    const b = new Uint8Array((central_ ? 46 : 30) + name.length), d = new DataView(b.buffer);
    let p = 0; const u16 = (v: number) => { d.setUint16(p, v, true); p += 2; }, u32 = (v: number) => { d.setUint32(p, v, true); p += 4; };
    u32(sig); if (central_) u16(20); u16(20); u16(0x0800); u16(0); u16(0); u16(0x5c21); u32(crc); u32(data.length); u32(data.length); u16(name.length); u16(0);
    if (central_) { u16(0); u16(0); u16(0); u32(0); u32(at); }
    b.set(name, p);
    return b;
  };
  for (const [n, text] of files) {
    const name = te.encode(n), data = te.encode(text), crc = crc32(data);
    const h = head(0x04034b50, false, name, data, crc, 0);
    central.push(head(0x02014b50, true, name, data, crc, offset));
    parts.push(h, data);
    offset += h.length + data.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22), d = new DataView(end.buffer);
  d.setUint32(0, 0x06054b50, true); d.setUint16(8, files.length, true); d.setUint16(10, files.length, true); d.setUint32(12, size, true); d.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export function makeXlsx(sheets: Sheet[]): Blob {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    // 0 text · 1 bold text · 2 number · 3 bold number
    ['xl/styles.xml', `${X}<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)] as [string, string]),
  ]);
}
