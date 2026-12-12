import React, { useMemo, useState } from 'react';
import { AVG_RTO_SHIPPING_COST_PKR } from '../constants/plans.ts';
import { formatPkr } from '../utils/format.ts';
import type { Order } from '../types/ordersure.ts';

interface AnalyticsViewProps {
  orders: Order[];
}

export function AnalyticsView({ orders }: AnalyticsViewProps) {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');

  const scopedOrders = useMemo(() => {
    const now = new Date();
    const cutoffDays = period === 'daily' ? 1 : period === 'weekly' ? 7 : 30;
    return orders.filter((o) => {
      const d = new Date(o.orderDate);
      if (Number.isNaN(d.getTime())) return true;
      const diffDays = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
      return diffDays <= cutoffDays;
    });
  }, [orders, period]);

  const metrics = useMemo(() => {
    const total = scopedOrders.length;
    const totalSalesPkr = scopedOrders
      .filter((o) => o.verificationStatus !== 'cancelled')
      .reduce((sum, o) => sum + o.orderValuePkr, 0);
    const delivered = scopedOrders.filter((o) => o.deliveryStatus === 'delivered').length;
    const failed = scopedOrders.filter(
      (o) => o.deliveryStatus === 'failed_attempt' || o.deliveryStatus === 'returned'
    ).length;
    const returned = scopedOrders.filter((o) => o.deliveryStatus === 'returned').length;
    const cancelled = scopedOrders.filter((o) => o.verificationStatus === 'cancelled').length;
    const confirmed = scopedOrders.filter((o) => o.verificationStatus === 'confirmed').length;

    const cancellationRate = total > 0 ? Math.round((cancelled / total) * 100) : 0;
    const returnRate = total > 0 ? Math.round((returned / total) * 100) : 0;
    const confirmationRate = total > 0 ? Math.round((confirmed / total) * 100) : 0;

    const estimatedLossesPkr = returned * AVG_RTO_SHIPPING_COST_PKR;
    const preventedCount = scopedOrders.filter(
      (o) =>
        o.verificationStatus === 'cancelled' ||
        (o.riskLevel === 'high' && o.deliveryStatus === 'awaiting_dispatch')
    ).length;
    const estimatedSavedPkr = preventedCount * AVG_RTO_SHIPPING_COST_PKR;

    return {
      total,
      totalSalesPkr,
      delivered,
      failed,
      returned,
      cancelled,
      cancellationRate,
      returnRate,
      confirmationRate,
      estimatedLossesPkr,
      estimatedSavedPkr,
    };
  }, [scopedOrders]);

  const cityPerformance = useMemo(() => {
    const map = new Map<
      string,
      { city: string; total: number; delivered: number; rto: number; gmv: number }
    >();
    scopedOrders.forEach((o) => {
      const curr = map.get(o.city) || {
        city: o.city,
        total: 0,
        delivered: 0,
        rto: 0,
        gmv: 0,
      };
      curr.total += 1;
      curr.gmv += o.orderValuePkr;
      if (o.deliveryStatus === 'delivered') curr.delivered += 1;
      if (o.deliveryStatus === 'returned' || o.verificationStatus === 'cancelled') curr.rto += 1;
      map.set(o.city, curr);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [scopedOrders]);

  const returnReasons = useMemo(() => {
    const map = new Map<string, number>();
    scopedOrders
      .filter((o) => o.returnReason)
      .forEach((o) => {
        map.set(o.returnReason, (map.get(o.returnReason) || 0) + 1);
      });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [scopedOrders]);

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold font-display text-white">
            COD Revenue &amp; Loss Prevention Report
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Based on {scopedOrders.length} orders within the selected window
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#192437] border border-white/[0.08]">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                period === p ? 'bg-[#FF7A30] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* 8 Financial & Outcome KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#94A3B8]">Active Sales Volume</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-white">
            {formatPkr(metrics.totalSalesPkr)}
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#94A3B8]">Successful Deliveries</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#22C55E]">
            {metrics.delivered}
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#94A3B8]">Failed / RTO Parcels</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#EF4444]">
            {metrics.failed}
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#94A3B8]">Confirmation Rate</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-white">
            {metrics.confirmationRate}%
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#94A3B8]">Cancellation Rate</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#F59E0B]">
            {metrics.cancellationRate}%
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#94A3B8]">Return (RTO) Rate</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#EF4444]">
            {metrics.returnRate}%
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#94A3B8]">Estimated RTO Losses</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#EF4444]">
            {formatPkr(metrics.estimatedLossesPkr)}
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#94A3B8]">Estimated Money Saved</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#FF7A30]">
            {formatPkr(metrics.estimatedSavedPkr)}
          </p>
        </div>
      </div>

      {/* City Breakdown & Return Reasons */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#192437] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.08]">
            <h3 className="text-base font-semibold font-display text-white">
              City-Level COD Performance
            </h3>
          </div>
          {cityPerformance.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#94A3B8]">
              No city data available for this period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.07] text-xs font-medium text-[#94A3B8]">
                    <th className="py-3 px-5">City</th>
                    <th className="py-3 px-4 text-right">Orders</th>
                    <th className="py-3 px-4 text-right">Delivered</th>
                    <th className="py-3 px-4 text-right">Cancelled/RTO</th>
                    <th className="py-3 px-5 text-right">Volume (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {cityPerformance.map((row) => (
                    <tr key={row.city}>
                      <td className="py-3 px-5 font-medium text-white">{row.city}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#94A3B8]">
                        {row.total}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#22C55E]">
                        {row.delivered}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#EF4444]">
                        {row.rto}
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums text-white">
                        {formatPkr(row.gmv)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold font-display text-white border-b border-white/[0.08] pb-3">
            Top Return &amp; Cancellation Reasons
          </h3>
          {returnReasons.length === 0 ? (
            <p className="text-sm text-[#94A3B8] py-4">
              No return or cancellation reasons recorded in this period.
            </p>
          ) : (
            <div className="space-y-3">
              {returnReasons.map(([reason, count]) => (
                <div key={reason} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-white truncate">{reason}</span>
                    <span className="font-mono text-[#FF7A30] tabular-nums shrink-0">
                      {count} order{count > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#101827] overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, (count / Math.max(1, scopedOrders.length)) * 250)}%` }}
                      className="h-full bg-[#FF7A30] rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
