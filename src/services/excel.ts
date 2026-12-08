import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import type { Expense, Recovery, SalonData, Service, WorkEntry, WorkServiceSnapshot } from '@/domain/models';
import { parseSalonData } from '@/domain/backupValidation';
import { getRangeSummary } from '@/domain/ledger';
import { formatTime12Hour, parseTime12Hour } from '@/domain/format';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const BACKUP_FORMAT = 'salon-cashflow';

function addSheet(workbook: XLSX.WorkBook, name: string, headings: string[], rows: unknown[][]) {
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headings, ...rows]), name);
}

function addRecordSheets(workbook: XLSX.WorkBook, data: SalonData, includeServices: boolean) {
  if (includeServices) addSheet(workbook, 'Services', ['Service ID', 'Name', 'Current rate', 'Active'], data.services.map((service) => [service.id, service.name, service.currentRate, service.active]));
  addSheet(workbook, 'Work', ['Work ID', 'Date', 'Time', 'Customer', 'Stylist', 'Service names', 'Total amount', 'Cash received', 'Online received', 'Created at', 'Updated at'],
    data.workEntries.map((entry) => [entry.id, entry.date, formatTime12Hour(entry.time), entry.customerName, entry.stylistName, entry.serviceNameSnapshot, entry.totalAmount, entry.cashReceived, entry.onlineReceived, entry.createdAt, entry.updatedAt]));
  addSheet(workbook, 'Work services', ['Work ID', 'Service ID', 'Service name', 'Service amount'],
    data.workEntries.flatMap((entry) => entry.serviceItems.map((item) => [entry.id, item.serviceId, item.serviceName, item.amount])));
  addSheet(workbook, 'Recoveries', ['Recovery ID', 'Work ID', 'Date', 'Amount', 'Payment method', 'Note'],
    data.recoveries.map((item) => [item.id, item.workEntryId, item.date, item.amount, item.paymentMethod, item.note]));
  addSheet(workbook, 'Expenses', ['Expense ID', 'Date', 'Category', 'Amount', 'Note', 'Created at'],
    data.expenses.map((item) => [item.id, item.date, item.category, item.amount, item.note, item.createdAt]));
}

export function createSalonBackupWorkbook(data: SalonData): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new();
  addSheet(workbook, 'Backup info', ['Field', 'Value'], [
    ['Format', BACKUP_FORMAT], ['Backup version', 1], ['Schema version', data.schemaVersion], ['Exported at', new Date().toISOString()],
  ]);
  addRecordSheets(workbook, data, true);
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
  addSheet(workbook, 'Summary', ['Measure', 'Amount', 'Period'], [
    ['From', startDate, `${startDate} to ${endDate}`], ['To', endDate, `${startDate} to ${endDate}`],
    ['Service value', summary.serviceValue, 'Selected period'], ['Cash received', summary.cashReceived, 'Selected period'],
    ['Online received', summary.onlineReceived, 'Selected period'], ['Expenses', summary.expenses, 'Selected period'],
    ['Net cashflow', summary.netCashflow, 'Selected period'], ['Open balances', summary.outstanding, 'All dates, as of report time'],
  ]);
  addRecordSheets(workbook, reportData, false);
  return workbook;
}

export async function shareWorkbook(workbook: XLSX.WorkBook, filename: string, dialogTitle: string): Promise<void> {
  const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array', compression: true }) as ArrayBuffer;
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
  return parseSalonData({ schemaVersion: 1, services, workEntries, recoveries, expenses });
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
