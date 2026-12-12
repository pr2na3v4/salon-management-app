import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import type { Customer, Expense, Recovery, SalonData, Service, WorkEntry, WorkServiceSnapshot } from '@/domain/models';
import { parseSalonData } from '@/domain/backupValidation';
import { getRangeSummary } from '@/domain/ledger';
import { formatTime12Hour, parseTime12Hour } from '@/domain/format';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const BACKUP_FORMAT = 'salon-cashflow';
const CHART_NS = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const DRAWING_NS = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
const OFFICE_REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

type ChartSeries = { name: string; column: number };
type ChartSpec = { title: string; kind: 'bar' | 'line'; row: number; column: number; series: ChartSeries[]; categoryColumn: number; firstRow: number; endRow: number };
const workbookCharts = new WeakMap<XLSX.WorkBook, { sheetName: string; specs: ChartSpec[] }>();

function excelColumn(index: number): string {
  let value = index + 1;
  let result = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function addDashboardSheet(workbook: XLSX.WorkBook, name: string, title: string, period: string, metrics: [string, string | number][]): void {
  const sheet = XLSX.utils.aoa_to_sheet([
    [title], [period], [], ['Key measure', 'Amount'],
    ...metrics,
    [], ['Charts below show collections and expenses. See Insights data for the underlying totals.'],
  ]);
  sheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } }];
  sheet['!cols'] = [{ wch: 29 }, { wch: 18 }, { wch: 4 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
  for (let row = 4; row < 4 + metrics.length; row++) {
    const cell = sheet[`B${row + 1}`];
    if (cell?.t === 'n') cell.z = '₹#,##0.00';
  }
  XLSX.utils.book_append_sheet(workbook, sheet, name);
}

function dateBuckets(data: SalonData, startDate?: string, endDate?: string, useMonths = false): { label: string; cash: number; online: number; expenses: number }[] {
  const dates = [...data.workEntries.map((item) => item.date), ...data.recoveries.map((item) => item.date), ...data.expenses.map((item) => item.date)]
    .filter((date) => (!startDate || date >= startDate) && (!endDate || date <= endDate)).sort();
  const dayCount = dates.length ? Math.ceil((Date.parse(`${dates[dates.length - 1]}T00:00:00Z`) - Date.parse(`${dates[0]}T00:00:00Z`)) / 86400000) + 1 : 0;
  const monthly = useMonths || dayCount > 45;
  const buckets = new Map<string, { label: string; cash: number; online: number; expenses: number }>();
  const bucket = (date: string) => {
    const key = monthly ? date.slice(0, 7) : date;
    const current = buckets.get(key) ?? { label: key, cash: 0, online: 0, expenses: 0 };
    buckets.set(key, current);
    return current;
  };
  for (const entry of data.workEntries) {
    if ((startDate && entry.date < startDate) || (endDate && entry.date > endDate)) continue;
    const current = bucket(entry.date);
    current.cash += entry.cashReceived;
    current.online += entry.onlineReceived;
  }
  for (const recovery of data.recoveries) {
    if ((startDate && recovery.date < startDate) || (endDate && recovery.date > endDate)) continue;
    const current = bucket(recovery.date);
    if (recovery.paymentMethod === 'cash') current.cash += recovery.amount;
    else current.online += recovery.amount;
  }
  for (const expense of data.expenses) {
    if ((startDate && expense.date < startDate) || (endDate && expense.date > endDate)) continue;
    bucket(expense.date).expenses += expense.amount;
  }
  return [...buckets.values()].sort((a, b) => a.label.localeCompare(b.label));
}

function addInsightsData(workbook: XLSX.WorkBook, data: SalonData, startDate?: string, endDate?: string, monthly = false): ChartSpec[] {
  const trends = dateBuckets(data, startDate, endDate, monthly);
  const categories = ['salon', 'household', 'groceries', 'medicines', 'other'].map((name) => ({ name, amount: data.expenses
    .filter((item) => item.category === name && (!startDate || item.date >= startDate) && (!endDate || item.date <= endDate))
    .reduce((sum, item) => sum + item.amount, 0) })).filter((item) => item.amount > 0);
  const serviceTotals = new Map<string, number>();
  for (const entry of data.workEntries) {
    if ((startDate && entry.date < startDate) || (endDate && entry.date > endDate)) continue;
    for (const service of entry.serviceItems) serviceTotals.set(service.serviceName, (serviceTotals.get(service.serviceName) ?? 0) + service.amount);
  }
  const services = [...serviceTotals.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount).slice(0, 10);
  const rows: unknown[][] = [['Date / month', 'Cash received', 'Online received', 'Expenses', 'Net cashflow'],
    ...trends.map((item) => [item.label, item.cash, item.online, item.expenses, item.cash + item.online - item.expenses]),
    [], ['Expense category', 'Amount'], ...categories.map((item) => [item.name, item.amount]),
    [], ['Service', 'Service value'], ...services.map((item) => [item.name, item.amount])];
  addSheet(workbook, 'Insights data', rows[0] as string[], rows.slice(1));
  const insightsSheet = workbook.Sheets['Insights data'];
  if (insightsSheet) {
    const amountColumns = [1, 2, 3, 4];
    for (let row = 2; row <= rows.length; row++) for (const col of amountColumns) {
      const cell = insightsSheet[`${excelColumn(col)}${row}`];
      if (cell?.t === 'n') cell.z = '₹#,##0.00';
    }
    insightsSheet['!cols'] = [{ wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 18 }, { wch: 18 }];
  }
  const trendEnd = Math.max(2, trends.length + 1);
  const expenseStart = trends.length + 4;
  const expenseEnd = expenseStart + categories.length - 1;
  const serviceStart = trends.length + categories.length + 6;
  const serviceEnd = serviceStart + services.length - 1;
  const chartSpecs: ChartSpec[] = [];
  if (trends.length) {
    chartSpecs.push({ title: 'Cash and online collections', kind: 'bar', row: 11, column: 0, categoryColumn: 0, firstRow: 2, endRow: trendEnd, series: [{ name: 'Cash received', column: 1 }, { name: 'Online received', column: 2 }] });
    chartSpecs.push({ title: 'Net cashflow trend', kind: 'line', row: 30, column: 0, categoryColumn: 0, firstRow: 2, endRow: trendEnd, series: [{ name: 'Net cashflow', column: 4 }] });
  }
  if (categories.length) chartSpecs.push({ title: 'Expenses by category', kind: 'bar', row: 11, column: 8, categoryColumn: 0, firstRow: expenseStart, endRow: expenseEnd, series: [{ name: 'Amount', column: 1 }] });
  if (services.length) chartSpecs.push({ title: 'Top services by value', kind: 'bar', row: 30, column: 8, categoryColumn: 0, firstRow: serviceStart, endRow: serviceEnd, series: [{ name: 'Service value', column: 1 }] });
  return chartSpecs;
}

function xmlEscape(value: string): string { return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;'); }

function encodeUtf8(value: string): Uint8Array {
  const bytes: number[] = [];
  for (const character of value) {
    const point = character.codePointAt(0) ?? 0;
    if (point < 0x80) bytes.push(point);
    else if (point < 0x800) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));
    else if (point < 0x10000) bytes.push(0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
    else bytes.push(0xf0 | (point >> 18), 0x80 | ((point >> 12) & 0x3f), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
  }
  return new Uint8Array(bytes);
}

function decodeUtf8(bytes: Uint8Array): string {
  let result = '';
  for (let index = 0; index < bytes.length;) {
    const first = bytes[index++];
    if (first < 0x80) { result += String.fromCharCode(first); continue; }
    const second = bytes[index++] & 0x3f;
    if (first < 0xe0) { result += String.fromCharCode(((first & 0x1f) << 6) | second); continue; }
    const third = bytes[index++] & 0x3f;
    if (first < 0xf0) { result += String.fromCharCode(((first & 0x0f) << 12) | (second << 6) | third); continue; }
    const fourth = bytes[index++] & 0x3f;
    const point = ((first & 0x07) << 18) | (second << 12) | (third << 6) | fourth;
    const supplementary = point - 0x10000;
    result += String.fromCharCode(0xd800 | (supplementary >> 10), 0xdc00 | (supplementary & 0x3ff));
  }
  return result;
}

function chartXml(spec: ChartSpec, chartId: number): string {
  const axes = spec.kind === 'bar' ? `<c:barDir val="col"/><c:grouping val="clustered"/>` : `<c:grouping val="standard"/>`;
  const category = excelColumn(spec.categoryColumn);
  const series = spec.series.map((item, index) => `<c:ser><c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:v>${xmlEscape(item.name)}</c:v></c:tx><c:cat><c:strRef><c:f>'Insights data'!$${category}$${spec.firstRow}:$${category}$${spec.endRow}</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>'Insights data'!$${excelColumn(item.column)}$${spec.firstRow}:$${excelColumn(item.column)}$${spec.endRow}</c:f></c:numRef></c:val></c:ser>`).join('');
  const plot = spec.kind === 'bar' ? `<c:barChart>${axes}${series}<c:gapWidth val="70"/><c:overlap val="0"/><c:axId val="${chartId * 2}"/><c:axId val="${chartId * 2 + 1}"/></c:barChart>` : `<c:lineChart>${axes}${series}<c:marker><c:symbol val="circle"/><c:size val="5"/></c:marker><c:smooth val="0"/><c:axId val="${chartId * 2}"/><c:axId val="${chartId * 2 + 1}"/></c:lineChart>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="${CHART_NS}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OFFICE_REL_NS}"><c:date1904 val="0"/><c:lang val="en-US"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:r><a:rPr lang="en-US"/><a:t>${xmlEscape(spec.title)}</a:t></a:r><a:endParaRPr lang="en-US"/></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}<c:catAx><c:axId val="${chartId * 2}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:tickLblPos val="nextTo"/><c:crossAx val="${chartId * 2 + 1}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx><c:valAx><c:axId val="${chartId * 2 + 1}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln><a:solidFill><a:srgbClr val="D9DEE8"/></a:solidFill><a:prstDash val="solid"/></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="₹#,##0.00" sourceLinked="0"/><c:tickLblPos val="nextTo"/><c:crossAx val="${chartId * 2}"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx></c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/><c:showDLblsOverMax val="0"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="E7EAF0"/></a:solidFill></a:ln></c:spPr><c:printSettings><c:headerFooter/><c:pageMargins b="0.75" l="0.7" r="0.7" t="0.75" header="0.3" footer="0.3"/><c:pageSetup/></c:printSettings></c:chartSpace>`;
}

function crc32(data: Uint8Array): number {
  let crc = -1;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

function patchWorkbookWithCharts(bytes: Uint8Array, charts: ChartSpec[], worksheetId: number): Uint8Array {
  if (!charts.length) return bytes;
  const decoder = { decode: decodeUtf8 };
  const encoder = { encode: encodeUtf8 };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('The Excel workbook could not be prepared for charts.');
  const fileCount = view.getUint16(eocd + 10, true);
  const directoryStart = view.getUint32(eocd + 16, true);
  const files = new Map<string, Uint8Array>();
  let cursor = directoryStart;
  for (let index = 0; index < fileCount; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('The Excel workbook has an unsupported ZIP layout.');
    const method = view.getUint16(cursor + 10, true);
    if (method !== 0) throw new Error('The Excel workbook chart step requires uncompressed worksheet data.');
    const size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    files.set(name, bytes.slice(dataStart, dataStart + size));
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  const sheetPath = `xl/worksheets/sheet${worksheetId}.xml`;
  let sheetXml = decoder.decode(files.get(sheetPath) ?? new Uint8Array());
  if (!sheetXml.includes('</worksheet>')) throw new Error('The dashboard sheet could not be connected to its charts.');
  const drawingPath = 'xl/drawings/drawing1.xml';
  const drawingRelsPath = 'xl/drawings/_rels/drawing1.xml.rels';
  const anchorXml = charts.map((chart, index) => {
    const fromCol = chart.column;
    const fromRow = chart.row;
    const toCol = fromCol + 7;
    const toRow = fromRow + 16;
    return `<xdr:twoCellAnchor><xdr:from><xdr:col>${fromCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${fromRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${toCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${toRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${index + 2}" name="Chart ${index + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${CHART_NS}"><c:chart xmlns:c="${CHART_NS}" xmlns:r="${OFFICE_REL_NS}" r:id="rId${index + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
  }).join('');
  files.set(drawingPath, encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="${DRAWING_NS}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anchorXml}</xdr:wsDr>`));
  files.set(drawingRelsPath, encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${charts.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${OFFICE_REL_NS}/chart" Target="../charts/chart${index + 1}.xml"/>`).join('')}</Relationships>`));
  for (let index = 0; index < charts.length; index++) files.set(`xl/charts/chart${index + 1}.xml`, encoder.encode(chartXml(charts[index], index + 1)));
  const sheetRelsPath = `xl/worksheets/_rels/sheet${worksheetId}.xml.rels`;
  const sheetRels = files.get(sheetRelsPath);
  const existingRids = sheetRels ? [...decoder.decode(sheetRels).matchAll(/Id="rId(\d+)"/g)].map((match) => Number(match[1])) : [];
  const drawingRid = Math.max(0, ...existingRids) + 1;
  const drawingRelationship = `<Relationship Id="rId${drawingRid}" Type="${OFFICE_REL_NS}/drawing" Target="../drawings/drawing1.xml"/>`;
  files.set(sheetRelsPath, encoder.encode(sheetRels ? decoder.decode(sheetRels).replace('</Relationships>', `${drawingRelationship}</Relationships>`) : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drawingRelationship}</Relationships>`));
  sheetXml = sheetXml.replace('</worksheet>', `<drawing r:id="rId${drawingRid}"/></worksheet>`);
  if (!sheetXml.includes('xmlns:r=')) sheetXml = sheetXml.replace('<worksheet ', `<worksheet xmlns:r="${OFFICE_REL_NS}" `);
  files.set(sheetPath, encoder.encode(sheetXml));
  const typesPath = '[Content_Types].xml';
  let types = decoder.decode(files.get(typesPath) ?? new Uint8Array());
  types = types.replace('</Types>', `<Override PartName="/${drawingPath}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>${charts.map((_, index) => `<Override PartName="/xl/charts/chart${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join('')}</Types>`);
  files.set(typesPath, encoder.encode(types));
  const entries = [...files.entries()].map(([name, data]) => ({ name: encoder.encode(name), data, crc: crc32(data), offset: 0 }));
  const localBytes = entries.reduce((sum, item) => sum + 30 + item.name.length + item.data.length, 0);
  const directoryBytes = entries.reduce((sum, item) => sum + 46 + item.name.length, 0);
  const result = new Uint8Array(localBytes + directoryBytes + 22);
  const outView = new DataView(result.buffer);
  let position = 0;
  const put16 = (v: number) => { outView.setUint16(position, v, true); position += 2; };
  const put32 = (v: number) => { outView.setUint32(position, v, true); position += 4; };
  for (const item of entries) {
    item.offset = position;
    put32(0x04034b50); put16(20); put16(0); put16(0); put16(0); put16(0); put32(item.crc); put32(item.data.length); put32(item.data.length); put16(item.name.length); put16(0);
    result.set(item.name, position); position += item.name.length;
    result.set(item.data, position); position += item.data.length;
  }
  const directoryStartOut = position;
  for (const item of entries) {
    put32(0x02014b50); put16(20); put16(20); put16(0); put16(0); put16(0); put16(0); put32(item.crc); put32(item.data.length); put32(item.data.length); put16(item.name.length); put16(0); put16(0); put16(0); put16(0); put32(0); put32(item.offset);
    result.set(item.name, position); position += item.name.length;
  }
  const actualDirectoryBytes = position - directoryStartOut;
  put32(0x06054b50); put16(0); put16(0); put16(entries.length); put16(entries.length); put32(actualDirectoryBytes); put32(directoryStartOut); put16(0);
  return result;
}

function addSheet(workbook: XLSX.WorkBook, name: string, headings: string[], rows: unknown[][]) {
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headings, ...rows]), name);
}

function addRecordSheets(workbook: XLSX.WorkBook, data: SalonData, includeServices: boolean, includeCustomers = false) {
  if (includeServices) addSheet(workbook, 'Services', ['Service ID', 'Name', 'Current rate', 'Active'], data.services.map((service) => [service.id, service.name, service.currentRate, service.active]));
  if (includeCustomers) addSheet(workbook, 'Customers', ['Customer ID', 'Name', 'Phone number'], data.customers.map((customer) => [customer.id, customer.name, customer.phoneNumber]));
  addSheet(workbook, 'Work', ['Work ID', 'Date', 'Time', 'Customer', 'Stylist', 'Service names', 'Total amount', 'Cash received', 'Online received', 'Created at', 'Updated at', 'Customer ID'],
    data.workEntries.map((entry) => [entry.id, entry.date, formatTime12Hour(entry.time), entry.customerName, entry.stylistName, entry.serviceNameSnapshot, entry.totalAmount, entry.cashReceived, entry.onlineReceived, entry.createdAt, entry.updatedAt, entry.customerId ?? '']));
  addSheet(workbook, 'Work services', ['Work ID', 'Service ID', 'Service name', 'Service amount'],
    data.workEntries.flatMap((entry) => entry.serviceItems.map((item) => [entry.id, item.serviceId, item.serviceName, item.amount])));
  addSheet(workbook, 'Recoveries', ['Recovery ID', 'Work ID', 'Date', 'Amount', 'Payment method', 'Note'],
    data.recoveries.map((item) => [item.id, item.workEntryId, item.date, item.amount, item.paymentMethod, item.note]));
  addSheet(workbook, 'Expenses', ['Expense ID', 'Date', 'Category', 'Amount', 'Note', 'Created at'],
    data.expenses.map((item) => [item.id, item.date, item.category, item.amount, item.note, item.createdAt]));
}

export function createSalonBackupWorkbook(data: SalonData): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new();
  const summary = getRangeSummary(data, '0000-01-01', '9999-12-31');
  addDashboardSheet(workbook, 'Overview', 'Salon cashflow overview', 'All records included in this backup', [
    ['Service value', summary.serviceValue], ['Cash received', summary.cashReceived], ['Online received', summary.onlineReceived],
    ['Total received', summary.totalReceived], ['Expenses', summary.expenses], ['Net cashflow', summary.netCashflow],
    ['Unpaid balance (all dates)', summary.outstanding],
  ]);
  addSheet(workbook, 'Backup info', ['Field', 'Value'], [
    ['Format', BACKUP_FORMAT], ['Backup version', 1], ['Schema version', data.schemaVersion], ['Exported at', new Date().toISOString()],
  ]);
  const charts = addInsightsData(workbook, data, undefined, undefined, true);
  workbookCharts.set(workbook, { sheetName: 'Overview', specs: charts });
  addRecordSheets(workbook, data, true, true);
  return workbook;
}

export function createSalonReportWorkbook(data: SalonData, startDate: string, endDate: string): XLSX.WorkBook {
  const inRange = (date: string) => date >= startDate && date <= endDate;
  const workEntries = data.workEntries.filter((item) => inRange(item.date));
  const recoveries = data.recoveries.filter((item) => inRange(item.date));
  const expenses = data.expenses.filter((item) => inRange(item.date));
  const reportData: SalonData = { ...data, services: [], workEntries, recoveries, expenses };
  const summary = getRangeSummary(data, startDate, endDate);
  const workbook = XLSX.utils.book_new();
  addDashboardSheet(workbook, 'Summary', 'Salon cashflow report', `${startDate} to ${endDate}`, [
    ['Service value', summary.serviceValue], ['Cash received', summary.cashReceived], ['Online received', summary.onlineReceived],
    ['Total received', summary.totalReceived], ['Expenses', summary.expenses], ['Net cashflow', summary.netCashflow],
    ['Unpaid balance (all dates)', summary.outstanding],
  ]);
  const charts = addInsightsData(workbook, reportData, startDate, endDate);
  workbookCharts.set(workbook, { sheetName: 'Summary', specs: charts });
  addRecordSheets(workbook, reportData, false);
  return workbook;
}

export async function shareWorkbook(workbook: XLSX.WorkBook, filename: string, dialogTitle: string): Promise<void> {
  const rawBytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array', compression: false }) as ArrayBuffer;
  const chartPlan = workbookCharts.get(workbook);
  const sheetId = chartPlan ? workbook.SheetNames.indexOf(chartPlan.sheetName) + 1 : 0;
  const bytes = chartPlan && sheetId > 0 ? patchWorkbookWithCharts(new Uint8Array(rawBytes), chartPlan.specs, sheetId) : new Uint8Array(rawBytes);
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  await file.write(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { dialogTitle, mimeType: XLSX_MIME, UTI: 'org.openxmlformats.spreadsheetml.sheet' });
}

function sheetRows(workbook: XLSX.WorkBook, name: string): Record<string, unknown>[] {
  const sheet = workbook.Sheets[name];
  if (!sheet) throw new Error(`The Excel backup is missing its ${name} sheet.`);
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
  const headings = (rows[0] ?? []).map((heading) => String(heading));
  return rows.slice(1).filter((row) => row.some((cell) => cell !== '')).map((row) => Object.fromEntries(headings.map((heading, index) => [heading, row[index] ?? ''])));
}

function asText(value: unknown): string { return String(value ?? '').trim(); }
function asAmount(value: unknown, field: string): number {
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount) || amount < 0) throw new Error(`The Excel backup has an invalid ${field}.`);
  return amount;
}
function asDate(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
  }
  return asText(value);
}
function asTime(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1) {
    const minutes = Math.round(value * 24 * 60) % (24 * 60);
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }
  const text = asText(value);
  const twelveHour = parseTime12Hour(text);
  if (twelveHour) return twelveHour;
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) return text;
  throw new Error('The Excel backup has an invalid work time.');
}
function asBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  return ['true', '1', 'yes', 'active'].includes(asText(value).toLowerCase());
}

function parseWorkbook(workbook: XLSX.WorkBook): SalonData {
  const info = new Map(sheetRows(workbook, 'Backup info').map((row) => [asText(row.Field), row.Value]));
  if (info.get('Format') !== BACKUP_FORMAT || Number(info.get('Backup version')) !== 1) throw new Error('This is not a supported Salon Cashflow Excel backup.');
  const services: Service[] = sheetRows(workbook, 'Services').map((row) => ({
    id: asText(row['Service ID']), name: asText(row.Name), currentRate: asAmount(row['Current rate'], 'service rate'), active: asBoolean(row.Active),
  }));
  const customers: Customer[] = (workbook.Sheets.Customers ? sheetRows(workbook, 'Customers') : []).map((row) => ({
    id: asText(row['Customer ID']), name: asText(row.Name), phoneNumber: asText(row['Phone number']),
  }));
  const serviceItemsByWork = new Map<string, WorkServiceSnapshot[]>();
  for (const row of sheetRows(workbook, 'Work services')) {
    const workId = asText(row['Work ID']);
    const service = { serviceId: asText(row['Service ID']), serviceName: asText(row['Service name']), amount: asAmount(row['Service amount'], 'service amount') };
    if (!service.serviceId || !service.serviceName) throw new Error('The Excel backup has an invalid selected service.');
    serviceItemsByWork.set(workId, [...(serviceItemsByWork.get(workId) ?? []), service]);
  }
  const workEntries: WorkEntry[] = sheetRows(workbook, 'Work').map((row) => {
    const id = asText(row['Work ID']);
    const totalAmount = asAmount(row['Total amount'], 'work total');
    const serviceItems = serviceItemsByWork.get(id) ?? [{ serviceId: asText(row['Service ID']) || 'legacy-service', serviceName: asText(row['Service names']) || 'Service', amount: totalAmount }];
    return {
      id, date: asDate(row.Date), time: asTime(row.Time), customerName: asText(row.Customer), stylistName: asText(row.Stylist),
      ...(asText(row['Customer ID']) ? { customerId: asText(row['Customer ID']) } : {}),
      serviceId: serviceItems[0].serviceId, serviceNameSnapshot: serviceItems.map((item) => item.serviceName).join(' + '), serviceItems,
      totalAmount, cashReceived: asAmount(row['Cash received'], 'cash payment'), onlineReceived: asAmount(row['Online received'], 'online payment'),
      createdAt: asText(row['Created at']), updatedAt: asText(row['Updated at']),
    };
  });
  const recoveries: Recovery[] = sheetRows(workbook, 'Recoveries').map((row) => ({
    id: asText(row['Recovery ID']), workEntryId: asText(row['Work ID']), date: asDate(row.Date), amount: asAmount(row.Amount, 'recovery amount'),
    paymentMethod: asText(row['Payment method']) as Recovery['paymentMethod'], note: asText(row.Note),
  }));
  const expenses: Expense[] = sheetRows(workbook, 'Expenses').map((row) => ({
    id: asText(row['Expense ID']), date: asDate(row.Date), category: asText(row.Category) as Expense['category'],
    amount: asAmount(row.Amount, 'expense amount'), note: asText(row.Note), createdAt: asText(row['Created at']),
  }));
  return parseSalonData({ schemaVersion: 1, services, customers, workEntries, recoveries, expenses });
}

export async function pickSalonBackup(): Promise<SalonData | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [XLSX_MIME, 'application/json', 'text/json'], copyToCacheDirectory: true, multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  if (asset.name.toLowerCase().endsWith('.json') || asset.mimeType?.includes('json')) {
    let parsed: unknown;
    try { parsed = JSON.parse(await file.text()) as unknown; }
    catch { throw new Error('This file is not valid JSON. Your current records have not changed.'); }
    if (typeof parsed !== 'object' || parsed === null || !('format' in parsed) || !('backupVersion' in parsed) || !('data' in parsed)) {
      throw new Error('This is not a Salon Cashflow backup. Your current records have not changed.');
    }
    const wrapper = parsed as { format?: unknown; backupVersion?: unknown; data?: unknown };
    if (wrapper.format !== BACKUP_FORMAT || wrapper.backupVersion !== 1) throw new Error('This backup version is not supported. Your current records have not changed.');
    return parseSalonData(wrapper.data);
  }
  try {
    const workbook = XLSX.read(new Uint8Array(await file.bytes()), { type: 'array', cellDates: false });
    return parseWorkbook(workbook);
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : 'The Excel file could not be read.'} Your current records have not changed.`);
  }
}
