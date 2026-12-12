import React, { useState } from 'react';
import { ArrowLeft, AlertCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { PAKISTAN_CITIES, PAKISTAN_COURIERS } from '../constants/plans.ts';
import { isValidPakistaniPhone } from '../utils/format.ts';
import type { Order, PaymentMethod, Store, Subscription } from '../types/ordersure.ts';

interface AddOrderViewProps {
  stores: Store[];
  activeStore: Store;
  subscription: Subscription;
  existingOrder?: Order | null;
  onCancel: () => void;
  onSaveNewOrder: (data: {
    store: Store;
    customerName: string;
    phone: string;
    address: string;
    city: string;
    productName: string;
    quantity: number;
    orderValuePkr: number;
    paymentMethod: PaymentMethod;
    courier: string;
    useAi: boolean;
  }) => Promise<void>;
  onUpdateOrder: (
    orderId: string,
    updates: Partial<Order>
  ) => Promise<void>;
}

export function AddOrderView({
  stores,
  activeStore,
  subscription,
  existingOrder,
  onCancel,
  onSaveNewOrder,
  onUpdateOrder,
}: AddOrderViewProps) {
  const [storeId, setStoreId] = useState(existingOrder?.storeId || activeStore.id);
  const [customerName, setCustomerName] = useState(existingOrder?.customerName || '');
  const [phone, setPhone] = useState(existingOrder?.phone || '');
  const [city, setCity] = useState(existingOrder?.city || activeStore.city || 'Lahore');
  const [address, setAddress] = useState(existingOrder?.address || '');
  const [productName, setProductName] = useState(existingOrder?.productName || '');
  const [quantity, setQuantity] = useState(String(existingOrder?.quantity || 1));
  const [orderValuePkr, setOrderValuePkr] = useState(String(existingOrder?.orderValuePkr || ''));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    existingOrder?.paymentMethod || 'COD'
  );
  const [courier, setCourier] = useState(
    existingOrder?.courier || activeStore.defaultCourier || 'TCS Express'
  );
  const [useAi, setUseAi] = useState(subscription.aiRiskEnabled);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const phoneLooksValid = phone.trim().length > 0 && isValidPakistaniPhone(phone);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (customerName.trim().length < 2) {
      setError('Customer name must be at least 2 characters.');
      return;
    }
    if (phone.trim().length < 6) {
      setError('Please enter a valid contact phone number.');
      return;
    }
    if (address.trim().length < 4) {
      setError('Please enter a delivery address.');
      return;
    }
    if (productName.trim().length < 2) {
      setError('Please enter the product name.');
      return;
    }
    const qtyNum = Math.max(1, Number(quantity) || 1);
    const valNum = Math.max(0, Number(orderValuePkr) || 0);

    const selectedStore = stores.find((s) => s.id === storeId) || activeStore;
    setSubmitting(true);
    try {
      if (existingOrder) {
        await onUpdateOrder(existingOrder.id, {
          storeId: selectedStore.id,
          storeName: selectedStore.name,
          customerName: customerName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          city,
          productName: productName.trim(),
          quantity: qtyNum,
          orderValuePkr: valNum,
          paymentMethod,
        });
      } else {
        await onSaveNewOrder({
          store: selectedStore,
          customerName: customerName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          city,
          productName: productName.trim(),
          quantity: qtyNum,
          orderValuePkr: valNum,
          paymentMethod,
          courier,
          useAi,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#94A3B8] hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Orders</span>
      </button>

      <form
        onSubmit={handleSubmit}
        className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 space-y-6"
      >
        <div className="border-b border-white/[0.08] pb-4">
          <h2 className="text-xl font-bold font-display text-white">
            {existingOrder ? `Edit Order ${existingOrder.orderNumber}` : 'Create New COD Order'}
          </h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            OrderSure evaluates phone pattern, address completeness, and order history automatically.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Storefront</label>
            <select
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF7A30]"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.city})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Payment Method</label>
            <div className="grid grid-cols-2 gap-2">
              {(['COD', 'Prepaid'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2.5 rounded-xl text-sm font-medium border transition-colors ${
                    paymentMethod === method
                      ? 'bg-[#FF7A30] border-[#FF7A30] text-white'
                      : 'bg-[#101827] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Customer Full Name</label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g., Bilal Ahmed Khan"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF7A30]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-[#94A3B8]">Mobile Number (PK)</label>
              {phone.trim().length > 0 && (
                <span
                  className={`text-[11px] font-medium ${
                    phoneLooksValid ? 'text-[#22C55E]' : 'text-[#F59E0B]'
                  }`}
                >
                  {phoneLooksValid ? 'Valid +92/03XX' : 'Unusual format'}
                </span>
              )}
            </div>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0300-1234567"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#FF7A30]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Destination City</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF7A30]"
            >
              {PAKISTAN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Preferred Courier</label>
            <select
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
              disabled={Boolean(existingOrder)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF7A30] disabled:opacity-60"
            >
              {PAKISTAN_COURIERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-medium text-[#94A3B8]">Delivery Street Address</label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House 14-B, Street 6, DHA Phase 2"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF7A30]"
            />
          </div>

          <div className="sm:col-span-2 grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1 space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">Product Name</label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Men's Cotton Kurta"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF7A30]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">Quantity</label>
              <input
                type="number"
                min={1}
                max={1000}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#FF7A30]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#94A3B8]">Order Value (PKR)</label>
              <input
                type="number"
                min={0}
                required
                value={orderValuePkr}
                onChange={(e) => setOrderValuePkr(e.target.value)}
                placeholder="4500"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 font-mono text-sm text-white focus:outline-none focus:border-[#FF7A30]"
              />
            </div>
          </div>
        </div>

        {!existingOrder && (
          <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#202D40] border border-white/[0.06]">
            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-[#FF7A30] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-white">
                  Run Gemini AI Risk Evaluation
                </p>
                <p className="text-xs text-[#94A3B8]">
                  {subscription.aiRiskEnabled
                    ? 'Combines Pakistan COD heuristics with Gemini AI pattern explanation.'
                    : 'Starter plan or higher required for AI explanation (rule scoring remains active).'}
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={useAi && subscription.aiRiskEnabled}
              disabled={!subscription.aiRiskEnabled}
              onChange={(e) => setUseAi(e.target.checked)}
              className="w-5 h-5 accent-[#FF7A30]"
            />
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
          <span className="text-xs text-[#94A3B8] hidden sm:inline">
            Usage: {subscription.ordersUsedThisMonth}/{subscription.monthlyOrderLimit} monthly orders
          </span>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl bg-[#202D40] text-sm font-medium text-[#94A3B8] hover:text-white min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold transition-colors min-h-[44px] disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Scoring & Saving...'
                  : existingOrder
                  ? 'Save Changes'
                  : 'Create & Score Order'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
