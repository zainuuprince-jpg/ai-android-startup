import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Send, CheckCircle2, Info } from 'lucide-react';
import { formatPkr } from '../utils/format.ts';
import { RiskIndicator, VerificationStatusLabel } from './StatusText.tsx';
import type { Order, VerificationStatus } from '../types/ordersure.ts';

interface VerificationViewProps {
  orders: Order[];
  smsProviderStatus: 'unconfigured' | 'configured';
  onPreviewCustomerLink: (tokenId: string) => void;
  onUpdateVerification: (order: Order, status: VerificationStatus) => Promise<void>;
  onSelectOrder: (order: Order) => void;
}

export function VerificationView({
  orders,
  smsProviderStatus,
  onPreviewCustomerLink,
  onUpdateVerification,
  onSelectOrder,
}: VerificationViewProps) {
  const [tab, setTab] = useState<'action_needed' | 'confirmed' | 'cancelled' | 'all'>('action_needed');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState('');

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (tab === 'action_needed') {
        return ['pending', 'link_sent', 'manual_review'].includes(o.verificationStatus);
      }
      if (tab === 'confirmed') return o.verificationStatus === 'confirmed';
      if (tab === 'cancelled') return o.verificationStatus === 'cancelled';
      return true;
    });
  }, [orders, tab]);

  const counts = useMemo(() => {
    const pending = orders.filter((o) =>
      ['pending', 'link_sent', 'manual_review'].includes(o.verificationStatus)
    ).length;
    const confirmed = orders.filter((o) => o.verificationStatus === 'confirmed').length;
    const cancelled = orders.filter((o) => o.verificationStatus === 'cancelled').length;
    return { pending, confirmed, cancelled };
  }, [orders]);

  const handleCopy = async (order: Order) => {
    const url = `${window.location.origin}/?verify=${order.verificationTokenId}`;
    await navigator.clipboard.writeText(
      `Confirm your ${order.storeName} order ${order.orderNumber} (${formatPkr(order.orderValuePkr)}): ${url} | Code: ${order.verificationCode}`
    );
    setCopiedId(order.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleReminder = async (order: Order) => {
    try {
      const res = await fetch('/api/sms/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: order.phone, orderNumber: order.orderNumber }),
      });
      const data = await res.json();
      setGatewayNotice(data.message);
      if (order.verificationStatus === 'pending' || order.verificationStatus === 'manual_review') {
        await onUpdateVerification(order, 'link_sent');
      }
    } catch {
      setGatewayNotice('Unable to verify SMS provider status.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest SMS Provider Status Banner */}
      <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-[#FF7A30] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-white">
              Customer Verification Links Active · SMS Provider:{' '}
              <span className="text-[#F59E0B]">
                {smsProviderStatus === 'configured' ? 'Connected' : 'Not Connected'}
              </span>
            </p>
            <p className="text-xs text-[#94A3B8]">
              Share unique confirmation links and 4-digit OTP codes with buyers, or open any link to test the live buyer confirmation page.
            </p>
          </div>
        </div>
        <div className="text-xs font-mono text-[#94A3B8] tabular-nums whitespace-nowrap">
          {counts.pending} Pending · {counts.confirmed} Confirmed · {counts.cancelled} Cancelled
        </div>
      </div>

      {gatewayNotice && (
        <div className="p-3.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-xs text-[#F59E0B]">
          {gatewayNotice}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {[
          { id: 'action_needed', label: `Needs Verification (${counts.pending})` },
          { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
          { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
          { id: 'all', label: `All (${orders.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'bg-[#FF7A30] text-white'
                : 'bg-[#192437] text-[#94A3B8] hover:text-white border border-white/[0.06]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Verification Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
            No orders in this verification queue.
          </div>
        ) : (
          filtered.map((order) => (
            <div
              key={order.id}
              className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#94A3B8]">
                  <button
                    type="button"
                    onClick={() => onSelectOrder(order)}
                    className="font-mono font-semibold text-white hover:text-[#FF7A30] tabular-nums"
                  >
                    {order.orderNumber}
                  </button>
                  <span>·</span>
                  <span className="text-white font-medium">{order.customerName}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{order.phone}</span>
                  <span>·</span>
                  <span>{order.city}</span>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <VerificationStatusLabel status={order.verificationStatus} />
                  <RiskIndicator level={order.riskLevel} score={order.riskScore} />
                  <span className="font-mono text-xs text-[#FF7A30] font-semibold tabular-nums">
                    {formatPkr(order.orderValuePkr)}
                  </span>
                  <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                    OTP: <strong className="text-white">{order.verificationCode}</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(order)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#202D40] hover:bg-[#2a3950] border border-white/10 text-xs font-medium text-white"
                >
                  {copiedId === order.id ? (
                    <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === order.id ? 'Copied' : 'Copy Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPreviewCustomerLink(order.verificationTokenId)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Buyer Page</span>
                </button>

                {['pending', 'link_sent', 'manual_review'].includes(order.verificationStatus) && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleReminder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#202D40] hover:bg-[#2a3950] border border-white/10 text-xs font-medium text-white"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Remind</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateVerification(order, 'confirmed')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-[#22C55E] text-xs font-medium"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirm</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
