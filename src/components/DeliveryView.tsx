import React, { useMemo, useState } from 'react';
import { Truck, RotateCcw, CheckCircle2, ExternalLink } from 'lucide-react';
import { PAKISTAN_COURIERS, RETURN_REASONS } from '../constants/plans.ts';
import { formatPkr } from '../utils/format.ts';
import { DeliveryStatusLabel, VerificationStatusLabel } from './StatusText.tsx';
import type { DeliveryStatus, Order } from '../types/ordersure.ts';

interface DeliveryViewProps {
  orders: Order[];
  onSelectOrder: (order: Order) => void;
  onUpdateDelivery: (
    order: Order,
    deliveryStatus: DeliveryStatus,
    courier: string,
    trackingNumber: string,
    attempts: number,
    returnReason: string
  ) => Promise<void>;
}

export function DeliveryView({
  orders,
  onSelectOrder,
  onUpdateDelivery,
}: DeliveryViewProps) {
  const [filter, setFilter] = useState<'all' | 'awaiting_dispatch' | 'in_transit' | 'delivered' | 'issues'>('all');
  const [rtoModalOrder, setRtoModalOrder] = useState<Order | null>(null);
  const [selectedReason, setSelectedReason] = useState(RETURN_REASONS[0]);
  const [saving, setSaving] = useState(false);

  const courierStats = useMemo(() => {
    return PAKISTAN_COURIERS.map((courier) => {
      const list = orders.filter((o) => o.courier === courier);
      const delivered = list.filter((o) => o.deliveryStatus === 'delivered').length;
      const returned = list.filter((o) => o.deliveryStatus === 'returned' || o.deliveryStatus === 'failed_attempt').length;
      const active = list.filter((o) => o.deliveryStatus === 'dispatched' || o.deliveryStatus === 'out_for_delivery').length;
      const completed = delivered + returned;
      const successRate = completed > 0 ? Math.round((delivered / completed) * 100) : null;
      return { courier, total: list.length, delivered, returned, active, successRate };
    });
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (filter === 'awaiting_dispatch') return o.deliveryStatus === 'awaiting_dispatch';
      if (filter === 'in_transit') {
        return o.deliveryStatus === 'dispatched' || o.deliveryStatus === 'out_for_delivery';
      }
      if (filter === 'delivered') return o.deliveryStatus === 'delivered';
      if (filter === 'issues') {
        return o.deliveryStatus === 'failed_attempt' || o.deliveryStatus === 'returned';
      }
      return true;
    });
  }, [orders, filter]);

  const handleQuickDispatch = async (order: Order) => {
    setSaving(true);
    try {
      const cn =
        order.trackingNumber ||
        `${order.courier.slice(0, 3).toUpperCase()}-${Math.floor(1000000 + Math.random() * 8999999)}`;
      await onUpdateDelivery(order, 'dispatched', order.courier, cn, Math.max(1, order.deliveryAttempts), '');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickDelivered = async (order: Order) => {
    setSaving(true);
    try {
      await onUpdateDelivery(
        order,
        'delivered',
        order.courier,
        order.trackingNumber || `CN-${order.orderNumber}`,
        Math.max(1, order.deliveryAttempts),
        ''
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRecordReturn = async () => {
    if (!rtoModalOrder) return;
    setSaving(true);
    try {
      await onUpdateDelivery(
        rtoModalOrder,
        'returned',
        rtoModalOrder.courier,
        rtoModalOrder.trackingNumber || `CN-${rtoModalOrder.orderNumber}`,
        Math.max(1, rtoModalOrder.deliveryAttempts + 1),
        selectedReason
      );
      setRtoModalOrder(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Courier Performance Grid */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {courierStats.map((c) => (
          <div
            key={c.courier}
            className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">{c.courier}</h3>
              <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                {c.total} parcels
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs pt-1">
              <div>
                <span className="text-[#94A3B8] block">Delivered</span>
                <span className="font-mono font-semibold text-[#22C55E] tabular-nums">
                  {c.delivered}
                </span>
              </div>
              <div>
                <span className="text-[#94A3B8] block">In Transit</span>
                <span className="font-mono font-semibold text-[#38BDF8] tabular-nums">
                  {c.active}
                </span>
              </div>
              <div>
                <span className="text-[#94A3B8] block">RTO / Fail</span>
                <span className="font-mono font-semibold text-[#EF4444] tabular-nums">
                  {c.returned}
                </span>
              </div>
            </div>
            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-[#94A3B8]">Delivery Success</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {c.successRate !== null ? `${c.successRate}%` : 'No completed'}
              </span>
            </div>
          </div>
        ))}
      </section>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {[
          { id: 'all', label: 'All Shipments' },
          { id: 'awaiting_dispatch', label: 'Awaiting Dispatch' },
          { id: 'in_transit', label: 'In Transit' },
          { id: 'delivered', label: 'Delivered' },
          { id: 'issues', label: 'Failed / Returned (RTO)' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id as typeof filter)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
              filter === item.id
                ? 'bg-[#FF7A30] text-white'
                : 'bg-[#192437] text-[#94A3B8] hover:text-white border border-white/[0.06]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Shipments List */}
      <div className="bg-[#192437] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06]">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#94A3B8]">
            No shipments match this delivery status.
          </div>
        ) : (
          filteredOrders.map((order) => (
            <div
              key={order.id}
              className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#94A3B8]">
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {order.orderNumber}
                  </span>
                  <span>·</span>
                  <span className="text-white font-medium">{order.courier}</span>
                  {order.trackingNumber && (
                    <>
                      <span>·</span>
                      <span className="font-mono text-[#FF7A30] tabular-nums">
                        {order.trackingNumber}
                      </span>
                    </>
                  )}
                  <span>·</span>
                  <span>{order.city}</span>
                  <span>·</span>
                  <span className="font-mono text-white tabular-nums">
                    {formatPkr(order.orderValuePkr)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <DeliveryStatusLabel status={order.deliveryStatus} />
                  <VerificationStatusLabel status={order.verificationStatus} />
                  <span className="text-xs text-[#94A3B8] font-mono tabular-nums">
                    Attempts: {order.deliveryAttempts}
                  </span>
                </div>

                {order.returnReason && (
                  <p className="text-xs text-[#EF4444]">
                    Return Reason: {order.returnReason}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {order.deliveryStatus === 'awaiting_dispatch' &&
                  order.verificationStatus !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleQuickDispatch(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-xs font-semibold"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Book Dispatch</span>
                    </button>
                  )}

                {(order.deliveryStatus === 'dispatched' ||
                  order.deliveryStatus === 'out_for_delivery' ||
                  order.deliveryStatus === 'failed_attempt') && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleQuickDelivered(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-[#22C55E] text-xs font-medium"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Delivered</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setRtoModalOrder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444]/25 text-[#EF4444] text-xs font-medium"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Log RTO Return</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#202D40] hover:bg-[#2a3950] text-xs text-white"
                >
                  <span>Details</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Record Return Modal */}
      {rtoModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#192437] border border-white/10 rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-semibold font-display text-white">
              Record Return to Origin ({rtoModalOrder.orderNumber})
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Select the courier-reported return reason for {rtoModalOrder.customerName} ({rtoModalOrder.city}).
            </p>
            <select
              value={selectedReason}
              onChange={(e) => setSelectedReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
            >
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRtoModalOrder(null)}
                className="px-4 py-2 rounded-xl bg-[#202D40] text-sm text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleRecordReturn}
                className="px-4 py-2 rounded-xl bg-[#EF4444] text-white text-sm font-semibold"
              >
                {saving ? 'Saving...' : 'Confirm RTO'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
