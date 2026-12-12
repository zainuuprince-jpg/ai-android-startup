import React from 'react';
import { Bell, CheckCheck, ShieldAlert, CheckCircle2, Truck, CreditCard } from 'lucide-react';
import type { NotificationItem, Order } from '../types/ordersure.ts';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  orders: Order[];
  onMarkRead: (id: string) => Promise<void>;
  onSelectOrder: (order: Order) => void;
}

export function NotificationsView({
  notifications,
  orders,
  onMarkRead,
  onSelectOrder,
}: NotificationsViewProps) {
  const renderIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'high_risk':
        return <ShieldAlert className="w-4 h-4 text-[#EF4444]" />;
      case 'order_confirmed':
        return <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />;
      case 'delivery_update':
        return <Truck className="w-4 h-4 text-[#F59E0B]" />;
      case 'subscription':
        return <CreditCard className="w-4 h-4 text-[#FF7A30]" />;
      default:
        return <Bell className="w-4 h-4 text-[#38BDF8]" />;
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold font-display text-white">Operational Alerts</h2>
          <p className="text-xs text-[#94A3B8]">
            High-risk COD flags, buyer confirmations, courier updates, and billing alerts
          </p>
        </div>
        <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
          {notifications.filter((n) => !n.isRead).length} unread
        </span>
      </div>

      <div className="bg-[#192437] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06]">
        {notifications.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#94A3B8]">
            No operational alerts yet. High-risk orders and buyer confirmations will appear here.
          </div>
        ) : (
          notifications.map((n) => {
            const linkedOrder = n.orderId ? orders.find((o) => o.id === n.orderId) : undefined;
            return (
              <div
                key={n.id}
                className={`p-5 flex items-start justify-between gap-4 ${
                  n.isRead ? 'opacity-70' : 'bg-[#202D40]/40'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#101827] border border-white/[0.06] flex items-center justify-center shrink-0 mt-0.5">
                    {renderIcon(n.type)}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">{n.title}</p>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{n.message}</p>
                    {linkedOrder && (
                      <button
                        type="button"
                        onClick={() => onSelectOrder(linkedOrder)}
                        className="text-xs font-medium text-[#FF7A30] hover:underline pt-1"
                      >
                        Inspect {linkedOrder.orderNumber}
                      </button>
                    )}
                  </div>
                </div>

                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(n.id)}
                    className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-white shrink-0 px-2.5 py-1.5 rounded-lg bg-[#202D40]"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
