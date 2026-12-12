import React, { useEffect, useState } from 'react';
import { CheckCircle2, PackageCheck, ShieldAlert, XCircle, ArrowLeft } from 'lucide-react';
import {
  getPublicVerificationToken,
  submitCustomerVerificationDecision,
} from '../services/firestoreService.ts';
import { formatPkr, hashOtp } from '../utils/format.ts';
import type { VerificationToken } from '../types/ordersure.ts';

interface CustomerVerifyPortalProps {
  tokenId: string;
  onExit?: () => void;
}

export function CustomerVerifyPortal({ tokenId, onExit }: CustomerVerifyPortalProps) {
  const [token, setToken] = useState<VerificationToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [otpInput, setOtpInput] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPublicVerificationToken(tokenId)
      .then((docData) => {
        if (active) setToken(docData);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load verification link.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tokenId]);

  const handleAction = async (decision: 'confirmed' | 'cancelled') => {
    if (!token) return;
    setError('');
    if (decision === 'confirmed') {
      const cleanedOtp = otpInput.trim();
      if (cleanedOtp.length !== 4) {
        setError('Please enter the 4-digit verification code provided for your order.');
        return;
      }
      const computedHash = await hashOtp(cleanedOtp, token.id);
      if (computedHash !== token.otpHash) {
        setError('Incorrect 4-digit verification code. Please check your SMS/order code.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await submitCustomerVerificationDecision(
        token,
        decision,
        decision === 'cancelled' ? cancelReason || 'Cancelled by customer via verification link' : 'Confirmed by customer via OTP link'
      );
      setToken({ ...token, status: decision, customerNote: cancelReason });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit confirmation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101827] text-white flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-[#192437] border border-white/10 rounded-2xl p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div>
            <p className="text-xs text-[#94A3B8]">OrderSure Buyer Verification</p>
            <h1 className="text-lg font-bold font-display text-white">Confirm COD Dispatch</h1>
          </div>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-white px-2.5 py-1.5 rounded-lg bg-[#202D40]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to App
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-[#94A3B8]">
            Loading order verification details...
          </div>
        ) : !token ? (
          <div className="py-8 text-center space-y-3">
            <ShieldAlert className="w-10 h-10 text-[#F59E0B] mx-auto" />
            <p className="text-sm font-medium">Verification link not found or expired</p>
            <p className="text-xs text-[#94A3B8]">
              Contact the store directly if you still wish to confirm your parcel.
            </p>
          </div>
        ) : token.status !== 'pending' ? (
          <div className="py-6 text-center space-y-3">
            {token.status === 'confirmed' ? (
              <CheckCircle2 className="w-12 h-12 text-[#22C55E] mx-auto" />
            ) : (
              <XCircle className="w-12 h-12 text-[#EF4444] mx-auto" />
            )}
            <h2 className="text-lg font-semibold font-display">
              {token.status === 'confirmed'
                ? 'Order Confirmed for Dispatch'
                : 'Order Cancelled'}
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Order <span className="font-mono text-white">{token.orderNumber}</span> from{' '}
              {token.storeName} is marked as <span className="text-white">{token.status}</span>.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="bg-[#202D40] rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Store</span>
                <span className="font-medium text-white">{token.storeName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Order Ref</span>
                <span className="font-mono text-white tabular-nums">{token.orderNumber}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Item</span>
                <span className="font-medium text-white truncate max-w-[200px]">
                  {token.productSummary}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Destination City</span>
                <span className="text-white">{token.city}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Phone</span>
                <span className="font-mono text-white tabular-nums">{token.maskedPhone}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
                <span className="text-[#94A3B8]">Cash on Delivery</span>
                <span className="font-mono font-bold text-[#FF7A30] tabular-nums">
                  {formatPkr(token.orderValuePkr)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#94A3B8]">
                4-Digit Order Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Enter 4-digit code"
                className="w-full px-4 py-3 rounded-xl bg-[#101827] border border-white/15 text-center font-mono text-lg tracking-[0.4em] text-white focus:outline-none focus:border-[#FF7A30]"
              />
            </div>

            {showCancelForm && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#94A3B8]">
                  Reason for cancellation (optional)
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g., Ordered by mistake / changed mind"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF7A30]"
                />
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444]">
                {error}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('confirmed')}
                className="w-full min-h-[48px] rounded-xl bg-[#22C55E] hover:bg-[#16a34a] text-[#08150d] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <PackageCheck className="w-4 h-4" />
                <span>{submitting ? 'Submitting...' : 'Confirm Cash on Delivery Order'}</span>
              </button>

              {!showCancelForm ? (
                <button
                  type="button"
                  onClick={() => setShowCancelForm(true)}
                  className="w-full min-h-[44px] rounded-xl bg-[#202D40] hover:bg-[#2a3950] text-[#94A3B8] hover:text-white text-sm font-medium transition-colors"
                >
                  Cancel this order instead
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleAction('cancelled')}
                  className="w-full min-h-[44px] rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444]/25 text-[#EF4444] border border-[#EF4444]/30 text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  Submit Order Cancellation
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
