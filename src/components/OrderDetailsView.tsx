import React, { useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  ExternalLink,
  Pencil,
  Trash2,
  Sparkles,
  Truck,
  Send,
  AlertCircle,
} from 'lucide-react';
import { PAKISTAN_COURIERS, RETURN_REASONS } from '../constants/plans.ts';
import { formatPkr, formatShortDate } from '../utils/format.ts';
import { RiskIndicator, VerificationStatusLabel, DeliveryStatusLabel } from './StatusText.tsx';
import type { DeliveryStatus, Order, VerificationStatus } from '../types/ordersure.ts';

interface OrderDetailsViewProps {
  order: Order;
  canUseAiRisk: boolean;
  onBack: () => void;
  onEdit: (order: Order) => void;
  onDelete: (order: Order) => Promise<void>;
  onReevaluateRisk: (order: Order) => Promise<void>;
  onUpdateVerification: (order: Order, status: VerificationStatus, note?: string) => Promise<void>;
  onUpdateDelivery: (
    order: Order,
    deliveryStatus: DeliveryStatus,
    courier: string,
    trackingNumber: string,
    attempts: number,
    returnReason: string
  ) => Promise<void>;
  onPreviewCustomerLink: (tokenId: string) => void;
}

export function OrderDetailsView({
  order,
  canUseAiRisk,
  onBack,
  onEdit,
  onDelete,
  onReevaluateRisk,
  onUpdateVerification,
  onUpdateDelivery,
  onPreviewCustomerLink,
}: OrderDetailsViewProps) {
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [smsStatusMsg, setSmsStatusMsg] = useState('');

  const [courier, setCourier] = useState(order.courier || PAKISTAN_COURIERS[0]);
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>(order.deliveryStatus);
  const [attempts, setAttempts] = useState(String(order.deliveryAttempts || 0));
  const [returnReason, setReturnReason] = useState(order.returnReason || '');
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [actionError, setActionError] = useState('');

  const verificationUrl = `${window.location.origin}/?verify=${order.verificationTokenId}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `Confirm your ${order.storeName} order (${order.orderNumber}): ${verificationUrl} · Code: ${order.verificationCode}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError('Clipboard unavailable. Copy the verification link manually.');
    }
  };

  const handleCheckSmsGateway = async () => {
    setActionError('');
    try {
      const res = await fetch('/api/sms/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: order.phone, orderNumber: order.orderNumber }),
      });
      const data = await res.json();
      setSmsStatusMsg(data.message || 'Checked SMS provider status.');
      if (order.verificationStatus === 'pending') {
        await onUpdateVerification(order, 'link_sent');
      }
    } catch {
      setActionError('Unable to check SMS provider status.');
    }
  };

  const handleSaveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setSavingDelivery(true);
    try {
      await onUpdateDelivery(
        order,
        deliveryStatus,
        courier,
        trackingNumber.trim(),
        Math.max(0, Number(attempts) || 0),
        deliveryStatus === 'returned' || deliveryStatus === 'failed_attempt' ? returnReason : ''
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update delivery status.');
    } finally {
      setSavingDelivery(false);
    }
  };

  const handleRiskRescan = async () => {
    setActionError('');
    setScoring(true);
    try {
      await onReevaluateRisk(order);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Risk evaluation failed.');
    } finally {
      setScoring(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(order);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete order.');
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#94A3B8] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Orders</span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onEdit(order)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#192437] hover:bg-[#202D40] border border-white/10 text-xs font-medium text-white"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Order</span>
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 text-xs font-medium text-[#EF4444]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 bg-[#192437] border border-[#EF4444]/40 rounded-xl px-3 py-1.5">
              <span className="text-xs text-[#EF4444]">Confirm delete?</span>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="text-xs font-semibold text-white bg-[#EF4444] px-2.5 py-1 rounded-lg"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-xs text-[#94A3B8] hover:text-white px-1.5"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Header Summary Card */}
      <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 grid md:grid-cols-3 gap-6">
        <div className="space-y-1.5">
          <p className="text-xs text-[#94A3B8]">
            {order.storeName} · {formatShortDate(order.orderDate)}
          </p>
          <h2 className="text-2xl font-bold font-mono tabular-nums text-white">
            {order.orderNumber}
          </h2>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <VerificationStatusLabel status={order.verificationStatus} />
            <span className="text-white/20">·</span>
            <DeliveryStatusLabel status={order.deliveryStatus} />
          </div>
        </div>

        <div className="space-y-1 text-sm">
          <p className="text-xs text-[#94A3B8]">Customer &amp; Destination</p>
          <p className="font-semibold text-white">{order.customerName}</p>
          <p className="font-mono text-xs text-[#94A3B8] tabular-nums">{order.phone}</p>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {order.address}, {order.city}
          </p>
        </div>

        <div className="space-y-1 md:text-right">
          <p className="text-xs text-[#94A3B8]">
            {order.productName} × {order.quantity} ({order.paymentMethod})
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#FF7A30]">
            {formatPkr(order.orderValuePkr)}
          </p>
          <div className="md:flex md:justify-end pt-1">
            <RiskIndicator level={order.riskLevel} score={order.riskScore} />
          </div>
        </div>
      </div>

      {/* Risk & Verification Split */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Explainable AI Risk Assessment */}
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div>
              <h3 className="text-base font-semibold font-display text-white">
                Explainable COD Risk Signals
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Confidence: <span className="font-mono text-white">{order.riskConfidence}%</span> · Engine:{' '}
                {order.riskSource === 'gemini_ai' ? 'Gemini AI + Rules' : 'Deterministic Rules'}
              </p>
            </div>
            <button
              type="button"
              disabled={scoring || !canUseAiRisk}
              onClick={handleRiskRescan}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#202D40] hover:bg-[#2a3950] border border-white/10 text-xs font-medium text-white disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FF7A30]" />
              <span>{scoring ? 'Evaluating...' : 'Re-Score with AI'}</span>
            </button>
          </div>

          <ul className="space-y-2 text-sm text-[#94A3B8]">
            {order.riskFactors.map((factor, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-[#FF7A30] mt-0.5">0{i + 1}.</span>
                <span>{factor}</span>
              </li>
            ))}
          </ul>

          <div className="p-3.5 rounded-xl bg-[#202D40] border border-white/[0.06] space-y-1">
            <p className="text-xs font-medium text-[#94A3B8]">Recommended Action (Manual Review)</p>
            <p className="text-sm text-white">{order.recommendedAction}</p>
          </div>
        </div>

        {/* Customer Verification Workflow */}
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 space-y-4">
          <div className="border-b border-white/[0.08] pb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold font-display text-white">
                Customer Confirmation Link &amp; OTP
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Buyer enters 4-digit OTP code to confirm or cancel dispatch
              </p>
            </div>
            <span className="font-mono text-base font-bold text-[#FF7A30] bg-[#202D40] px-3 py-1 rounded-lg tabular-nums">
              OTP: {order.verificationCode}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#101827] border border-white/10 flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-[#94A3B8] truncate">{verificationUrl}</span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#FF7A30] hover:underline shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onPreviewCustomerLink(order.verificationTokenId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Customer Verification Page</span>
            </button>

            <button
              type="button"
              onClick={handleCheckSmsGateway}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#202D40] hover:bg-[#2a3950] border border-white/10 text-xs font-medium text-white"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Dispatch via SMS Gateway</span>
            </button>
          </div>

          {smsStatusMsg && (
            <p className="text-xs text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/25 p-3 rounded-xl">
              {smsStatusMsg}
            </p>
          )}

          <div className="pt-2 border-t border-white/[0.07] flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#94A3B8] mr-2">Manual Override:</span>
            <button
              type="button"
              onClick={() => onUpdateVerification(order, 'confirmed')}
              className="px-3 py-1.5 rounded-lg bg-[#22C55E]/15 text-[#22C55E] text-xs font-medium hover:bg-[#22C55E]/25"
            >
              Mark Confirmed
            </button>
            <button
              type="button"
              onClick={() => onUpdateVerification(order, 'cancelled')}
              className="px-3 py-1.5 rounded-lg bg-[#EF4444]/15 text-[#EF4444] text-xs font-medium hover:bg-[#EF4444]/25"
            >
              Mark Cancelled
            </button>
          </div>
        </div>
      </div>

      {/* Delivery & Courier Tracking Form */}
      <form
        onSubmit={handleSaveDelivery}
        className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <Truck className="w-4 h-4 text-[#FF7A30]" />
          <h3 className="text-base font-semibold font-display text-white">
            Courier Dispatch &amp; Delivery Outcome
          </h3>
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Courier Partner</label>
            <select
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
            >
              {PAKISTAN_COURIERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Tracking / CN Number</label>
            <input
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="e.g., TCS-8841209"
              className="w-full px-3 py-2.5 rounded-xl bg-[#101827] border border-white/10 font-mono text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Delivery Status</label>
            <select
              value={deliveryStatus}
              onChange={(e) => setDeliveryStatus(e.target.value as DeliveryStatus)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
            >
              <option value="awaiting_dispatch">Awaiting Dispatch</option>
              <option value="dispatched">Dispatched</option>
              <option value="out_for_delivery">Out for Delivery</option>
              <option value="delivered">Delivered</option>
              <option value="failed_attempt">Failed Attempt</option>
              <option value="returned">Returned (RTO)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Delivery Attempts</label>
            <input
              type="number"
              min={0}
              max={15}
              value={attempts}
              onChange={(e) => setAttempts(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#101827] border border-white/10 font-mono text-sm text-white"
            />
          </div>
        </div>

        {(deliveryStatus === 'returned' || deliveryStatus === 'failed_attempt') && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Return / Failure Reason</label>
            <select
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
            >
              <option value="">Select documented reason...</option>
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingDelivery}
            className="px-5 py-2.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {savingDelivery ? 'Saving Tracking...' : 'Save Delivery Update'}
          </button>
        </div>
      </form>
    </div>
  );
}
