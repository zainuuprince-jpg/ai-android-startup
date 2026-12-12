export function formatPkr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString('en-PK')}`;
}

export function maskPhone(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length <= 6) return '***-****';
  return `${cleaned.slice(0, 4)}-***-${cleaned.slice(-4)}`;
}

export function generateSafeId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateOtpCode(): string {
  const num = 1000 + Math.floor(Math.random() * 9000);
  return String(num);
}

export async function hashOtp(otpCode: string, tokenId: string): Promise<string> {
  const data = new TextEncoder().encode(`${otpCode.trim()}:${tokenId}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatShortDate(isoOrDate: string): string {
  if (!isoOrDate) return '—';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function normalizePakistaniPhone(phone: string): string {
  return phone.replace(/[\s\-()]/g, '');
}

export function isValidPakistaniPhone(phone: string): boolean {
  const cleaned = normalizePakistaniPhone(phone);
  return /^(?:\+92|0092|92|0)?3[0-9]{9}$/.test(cleaned);
}

export interface ParsedCsvOrder {
  customerName: string;
  phone: string;
  address: string;
  city: string;
  productName: string;
  quantity: number;
  orderValuePkr: number;
  paymentMethod: 'COD' | 'Prepaid';
}

export function parseOrdersCsv(csvText: string): ParsedCsvOrder[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (names: string[]) => header.findIndex((h) => names.some((n) => h.includes(n)));

  const nameCol = idx(['customer', 'name']);
  const phoneCol = idx(['phone', 'mobile', 'contact']);
  const addrCol = idx(['address', 'street']);
  const cityCol = idx(['city']);
  const prodCol = idx(['product', 'item']);
  const qtyCol = idx(['qty', 'quantity']);
  const valCol = idx(['value', 'amount', 'price', 'total']);
  const payCol = idx(['payment', 'method']);

  const results: ParsedCsvOrder[] = [];
  for (let i = 1; i < Math.min(lines.length, 51); i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const customerName = cols[nameCol >= 0 ? nameCol : 0] || 'Customer';
    const phone = cols[phoneCol >= 0 ? phoneCol : 1] || '';
    const address = cols[addrCol >= 0 ? addrCol : 2] || '';
    const city = cols[cityCol >= 0 ? cityCol : 3] || 'Lahore';
    const productName = cols[prodCol >= 0 ? prodCol : 4] || 'E-Commerce Parcel';
    const quantity = Math.max(1, Number(cols[qtyCol >= 0 ? qtyCol : 5]) || 1);
    const orderValuePkr = Math.max(0, Number(cols[valCol >= 0 ? valCol : 6]) || 2500);
    const rawPay = (cols[payCol >= 0 ? payCol : 7] || 'COD').toLowerCase();
    const paymentMethod: 'COD' | 'Prepaid' = rawPay.includes('pre') ? 'Prepaid' : 'COD';

    if (customerName && phone) {
      results.push({
        customerName: customerName.slice(0, 100),
        phone: phone.slice(0, 25),
        address: (address || 'Address pending confirmation').slice(0, 280),
        city: city.slice(0, 80),
        productName: productName.slice(0, 160),
        quantity,
        orderValuePkr,
        paymentMethod,
      });
    }
  }
  return results;
}
