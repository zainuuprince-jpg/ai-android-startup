import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import type { DeliveryStatus, RiskLevel, VerificationStatus } from '../types/ordersure.ts';

export function RiskIndicator({ level, score }: { level: RiskLevel; score?: number }) {
  if (level === 'high') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EF4444] whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span>High Risk</span>
        {typeof score === 'number' && <span className="font-mono tabular-nums">({score})</span>}
      </span>
    );
  }
  if (level === 'medium') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F59E0B] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>Medium Risk</span>
        {typeof score === 'number' && <span className="font-mono tabular-nums">({score})</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22C55E] whitespace-nowrap">
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      <span>Low Risk</span>
      {typeof score === 'number' && <span className="font-mono tabular-nums">({score})</span>}
    </span>
  );
}

export function VerificationStatusLabel({ status }: { status: VerificationStatus }) {
  switch (status) {
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22C55E] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Confirmed</span>
        </span>
      );
    case 'link_sent':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] whitespace-nowrap">
          <Send className="w-3.5 h-3.5 shrink-0" />
          <span>Link Sent</span>
        </span>
      );
    case 'manual_review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B] whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Manual Review</span>
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EF4444] whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Cancelled</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Pending</span>
        </span>
      );
  }
}

export function DeliveryStatusLabel({ status }: { status: DeliveryStatus }) {
  switch (status) {
    case 'delivered':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22C55E] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Delivered</span>
        </span>
      );
    case 'out_for_delivery':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF7A30] whitespace-nowrap">
          <Truck className="w-3.5 h-3.5 shrink-0" />
          <span>Out for Delivery</span>
        </span>
      );
    case 'dispatched':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] whitespace-nowrap">
          <Truck className="w-3.5 h-3.5 shrink-0" />
          <span>Dispatched</span>
        </span>
      );
    case 'failed_attempt':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B] whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Failed Attempt</span>
        </span>
      );
    case 'returned':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EF4444] whitespace-nowrap">
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>Returned (RTO)</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Awaiting Dispatch</span>
        </span>
      );
  }
}
