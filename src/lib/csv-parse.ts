/**
 * A small, strict CSV reader (RFC 4180): quoted cells, "" for a quote inside a cell, line breaks inside quotes, \r\n or \n, a leading BOM.
 * Returns rows of cells. Throws a plain Error with a readable message when the file is broken.
 */
export function parseCsv(text: string, limits: { maxRows: number; maxCols: number }): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let wasQuoted = false;
  const endCell = () => { row.push(cell); cell = ""; wasQuoted = false; if (row.length > limits.maxCols) throw new Error(`Too many columns (more than ${limits.maxCols}).`); };
  const endRow = () => {
    endCell();
    if (!(row.length === 1 && row[0] === "")) rows.push(row); // skip empty lines
    row = [];
    if (rows.length > limits.maxRows + 1) throw new Error(`Too many rows (more than ${limits.maxRows}). Split the file.`);
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      if (cell !== "" || wasQuoted) throw new Error(`A quote in the middle of a cell near row ${rows.length + 1}. Wrap the whole cell in quotes and double any inner quote.`);
      inQuotes = true; wasQuoted = true;
    } else if (ch === ",") endCell();
    else if (ch === "\n") endRow();
    else if (ch === "\r") { if (text[i + 1] !== "\n") endRow(); }
    else cell += ch;
  }
  if (inQuotes) throw new Error("A quoted cell is never closed (missing closing quote).");
  if (cell !== "" || row.length) endRow();
  return rows;
}
