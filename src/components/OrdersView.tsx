import React, { useMemo, useState } from 'react';
import { Plus, Search, Upload, ChevronRight, X, AlertCircle } from 'lucide-react';
import { formatPkr, formatShortDate, parseOrdersCsv } from '../utils/format.ts';
import { RiskIndicator, VerificationStatusLabel, DeliveryStatusLabel } from './StatusText.tsx';
import type { Order, Store, Subscription } from '../types/ordersure.ts';

interface OrdersViewProps {
  orders: Order[];
  activeStore: Store;
  subscription: Subscription;
  onCreateOrderClick: () => void;
  onSelectOrder: (order: Order) => void;
  onImportOrders: (
    rows: Array<{
      customerName: string;
      phone: string;
      address: string;
      city: string;
      productName: string;
      quantity: number;
      orderValuePkr: number;
      paymentMethod: 'COD' | 'Prepaid';
    }>
  ) => Promise<void>;
}

type OrderFilter = 'all' | 'pending' | 'confirmed' | 'cancelled' | 'delivered' | 'returned' | 'high_risk';

export function OrdersView({
  orders,
  activeStore,
  subscription,
  onCreateOrderClick,
  onSelectOrder,
  onImportOrders,
}: OrdersViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === 'pending') {
        if (!['pending', 'link_sent', 'manual_review'].includes(o.verificationStatus)) return false;
      } else if (filter === 'confirmed' && o.verificationStatus !== 'confirmed') {
        return false;
      } else if (filter === 'cancelled' && o.verificationStatus !== 'cancelled') {
        return false;
      } else if (filter === 'delivered' && o.deliveryStatus !== 'delivered') {
        return false;
      } else if (filter === 'returned' && o.deliveryStatus !== 'returned') {
        return false;
      } else if (filter === 'high_risk' && o.riskLevel !== 'high') {
        return false;
      }

      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q)
      );
    });
  }, [orders, search, filter]);

  const handleImportSubmit = async () => {
    setImportError('');
    const parsed = parseOrdersCsv(csvText);
    if (parsed.length === 0) {
      setImportError('No valid rows found. Include header columns: customerName, phone, address, city, productName, quantity, orderValuePkr, paymentMethod.');
      return;
    }
    if (subscription.ordersUsedThisMonth + parsed.length > subscription.monthlyOrderLimit) {
      setImportError(
        `Importing ${parsed.length} orders exceeds your ${subscription.planName} monthly limit (${subscription.ordersUsedThisMonth}/${subscription.monthlyOrderLimit}).`
      );
      return;
    }

    setImporting(true);
    try {
      await onImportOrders(parsed);
      setCsvText('');
      setShowImport(false);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const fillSampleCsv = () => {
    setCsvText(
      `customerName,phone,address,city,productName,quantity,orderValuePkr,paymentMethod\n` +
        `Sana Tariq,0322-4419820,House 18 Block H DHA Phase 5,Lahore,Silk Scarf Collection,2,4600,COD\n` +
        `Kamran Shah,0315-88201,Near Bus Stand,Multan,Leather Jacket,1,16500,COD`
    );
  };

  const filterTabs: Array<{ id: OrderFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'pending', label: 'Pending / Review' },
    { id: 'high_risk', label: 'High Risk' },
    { id: 'confirmed', label: 'Confirmed' },
    { id: 'delivered', label: 'Delivered' },
    { id: 'returned', label: 'Returned' },
    { id: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <div className="space-y-5">
      {/* Search + Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, phone, or city..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#192437] border border-white/10 text-sm text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FF7A30]"
          />
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#192437] hover:bg-[#202D40] border border-white/10 text-sm font-medium text-white transition-colors min-h-[44px] whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-[#94A3B8]" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={onCreateOrderClick}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold transition-colors min-h-[44px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Order</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {filterTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
              filter === tab.id
                ? 'bg-[#FF7A30] text-white'
                : 'bg-[#192437] text-[#94A3B8] hover:text-white border border-white/[0.06]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Orders Table (Desktop) & Card Rows (Mobile) */}
      <div className="bg-[#192437] border border-white/[0.08] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-white">No matching orders found</p>
            <p className="text-xs text-[#94A3B8]">
              Adjust your search filter or create a new COD order for {activeStore.name}.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-[#94A3B8]">
                    <th className="py-3.5 px-5">Order</th>
                    <th className="py-3.5 px-4">Customer &amp; City</th>
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-4">Risk Score</th>
                    <th className="py-3.5 px-4">Verification</th>
                    <th className="py-3.5 px-5">Delivery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filtered.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => onSelectOrder(order)}
                      className="hover:bg-[#202D40]/70 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="font-mono text-xs font-semibold text-white tabular-nums">
                          {order.orderNumber}
                        </div>
                        <div className="text-xs text-[#94A3B8]">
                          {formatShortDate(order.orderDate)} · {order.paymentMethod}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-white">{order.customerName}</div>
                        <div className="text-xs text-[#94A3B8]">
                          <span className="font-mono tabular-nums">{order.phone}</span> · {order.city}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-white truncate max-w-[180px]">{order.productName}</div>
                        <div className="text-xs text-[#94A3B8]">Qty {order.quantity} · {order.storeName}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-white tabular-nums whitespace-nowrap">
                        {formatPkr(order.orderValuePkr)}
                      </td>
                      <td className="py-3.5 px-4">
                        <RiskIndicator level={order.riskLevel} score={order.riskScore} />
                      </td>
                      <td className="py-3.5 px-4">
                        <VerificationStatusLabel status={order.verificationStatus} />
                      </td>
                      <td className="py-3.5 px-5">
                        <DeliveryStatusLabel status={order.deliveryStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Touch Rows */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {filtered.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="w-full text-left p-4 flex items-center justify-between gap-3 hover:bg-[#202D40]/60 transition-colors min-h-[68px]"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="font-mono font-semibold text-white tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span>·</span>
                      <span className="truncate">{order.city}</span>
                    </div>
                    <p className="text-sm font-medium text-white truncate">
                      {order.customerName} — {order.productName}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-0.5">
                      <RiskIndicator level={order.riskLevel} score={order.riskScore} />
                      <VerificationStatusLabel status={order.verificationStatus} />
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-white tabular-nums">
                      {formatPkr(order.orderValuePkr)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* CSV Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#192437] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold font-display text-white">Import Orders via CSV</h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#202D40]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#94A3B8]">
              Paste CSV rows with columns: <code className="font-mono text-white">customerName, phone, address, city, productName, quantity, orderValuePkr, paymentMethod</code>. Each imported order is automatically risk-scored.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={fillSampleCsv}
                className="text-xs font-medium text-[#FF7A30] hover:underline"
              >
                Insert sample CSV rows
              </button>
            </div>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="customerName,phone,address,city,productName,quantity,orderValuePkr,paymentMethod"
              className="w-full rounded-xl bg-[#101827] border border-white/10 p-3 font-mono text-xs text-white focus:outline-none focus:border-[#FF7A30]"
            />
            {importError && (
              <div className="p-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="px-4 py-2 rounded-xl bg-[#202D40] text-sm text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleImportSubmit}
                className="px-4 py-2 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold disabled:opacity-60"
              >
                {importing ? 'Importing & Scoring...' : 'Import Orders'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
