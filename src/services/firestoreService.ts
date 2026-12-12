import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { SUBSCRIPTION_PLANS } from '../constants/plans.ts';
import {
  generateOtpCode,
  generateSafeId,
  hashOtp,
  maskPhone,
  normalizePakistaniPhone,
} from '../utils/format.ts';
import type {
  ActivityLog,
  Business,
  Customer,
  DeliveryStatus,
  NotificationItem,
  Order,
  PaymentMethod,
  PaymentTransaction,
  PlanId,
  RiskEvaluationResponse,
  Store,
  Subscription,
  UserProfile,
  VerificationStatus,
  VerificationToken,
} from '../types/ordersure.ts';

function sanitizeStr(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

export async function bootstrapTenantWorkspace(user: User): Promise<{
  profile: UserProfile;
  business: Business;
  stores: Store[];
  subscription: Subscription;
}> {
  const uid = user.uid;
  const email = sanitizeStr(user.email || 'merchant@ordersure.pk', 200);
  const displayName = sanitizeStr(user.displayName || email.split('@')[0] || 'Merchant', 100);

  // 1. User Profile
  const userRef = doc(db, 'users', uid);
  let profile: UserProfile;
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      profile = userSnap.data() as UserProfile;
    } else {
      const defaultStoreId = `store_${uid.slice(0, 12)}_main`;
      const newProfile: UserProfile = {
        uid,
        email,
        displayName,
        phone: '',
        role: 'owner',
        activeStoreId: defaultStoreId,
      };
      await setDoc(userRef, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profile = newProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  // 2. Business
  const bizRef = doc(db, 'businesses', uid);
  let business: Business;
  try {
    const bizSnap = await getDoc(bizRef);
    if (bizSnap.exists()) {
      business = { id: bizSnap.id, ...(bizSnap.data() as Omit<Business, 'id'>) };
    } else {
      const bizPayload = {
        ownerId: uid,
        name: `${displayName.split(' ')[0]} Commerce`,
        country: 'Pakistan',
        currency: 'PKR' as const,
        defaultCourier: 'TCS Express',
        autoRiskThreshold: 65,
        smsProviderStatus: 'unconfigured' as const,
      };
      await setDoc(bizRef, {
        ...bizPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      business = { id: uid, ...bizPayload };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `businesses/${uid}`);
  }

  // 3. Stores
  let stores: Store[] = [];
  try {
    const storesQuery = query(collection(db, 'stores'), where('ownerId', '==', uid), limit(25));
    const storesSnap = await getDocs(storesQuery);
    stores = storesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Store, 'id'>) }));

    if (stores.length === 0) {
      const storeId = profile.activeStoreId || `store_${uid.slice(0, 12)}_main`;
      const storePayload = {
        ownerId: uid,
        name: `${displayName.split(' ')[0]} Main Store`,
        city: 'Lahore',
        domain: 'store.ordersure.pk',
        defaultCourier: 'TCS Express',
        codFeePkr: 250,
        isActive: true,
      };
      await setDoc(doc(db, 'stores', storeId), {
        ...storePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      stores = [{ id: storeId, ...storePayload }];
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'stores');
  }

  // 4. Subscription (Starts on 14-day Professional Trial so all AI & Analytics work immediately)
  const subRef = doc(db, 'subscriptions', uid);
  let subscription: Subscription;
  try {
    const subSnap = await getDoc(subRef);
    if (subSnap.exists()) {
      subscription = { id: subSnap.id, ...(subSnap.data() as Omit<Subscription, 'id'>) };
    } else {
      const pro = SUBSCRIPTION_PLANS.professional;
      const subPayload = {
        ownerId: uid,
        planId: pro.id,
        planName: pro.name,
        pricePkr: pro.pricePkr,
        monthlyOrderLimit: pro.monthlyOrderLimit,
        ordersUsedThisMonth: 0,
        storeLimit: pro.storeLimit,
        aiRiskEnabled: pro.aiRiskEnabled,
        aiAssistantEnabled: pro.aiAssistantEnabled,
        status: 'trial' as const,
      };
      await setDoc(subRef, {
        ...subPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      subscription = { id: uid, ...subPayload };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subscriptions/${uid}`);
  }

  return { profile, business, stores, subscription };
}

export async function fetchTenantOrders(uid: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchTenantCustomers(uid: string): Promise<Customer[]> {
  try {
    const q = query(collection(db, 'customers'), where('ownerId', '==', uid), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'customers');
  }
}

export async function fetchTenantNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function fetchTenantPayments(uid: string): Promise<PaymentTransaction[]> {
  try {
    const q = query(
      collection(db, 'payment_transactions'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentTransaction, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payment_transactions');
  }
}

export async function fetchTenantActivityLogs(uid: string): Promise<ActivityLog[]> {
  try {
    const q = query(
      collection(db, 'activity_logs'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activity_logs');
  }
}

export async function syncPendingVerificationTokens(uid: string, orders: Order[]): Promise<boolean> {
  try {
    const q = query(collection(db, 'verification_tokens'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const orderMap = new Map(orders.map((o) => [o.id, o]));
    let changed = false;

    for (const tokenDoc of snap.docs) {
      const tokenData = tokenDoc.data() as VerificationToken;
      const linkedOrder = orderMap.get(tokenData.orderId);
      if (!linkedOrder) continue;
      if (
        (tokenData.status === 'confirmed' && linkedOrder.verificationStatus !== 'confirmed') ||
        (tokenData.status === 'cancelled' && linkedOrder.verificationStatus !== 'cancelled')
      ) {
        await updateDoc(doc(db, 'orders', linkedOrder.id), {
          verificationStatus: tokenData.status,
          updatedAt: serverTimestamp(),
        });
        changed = true;
      }
    }
    return changed;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'verification_tokens');
  }
}

export async function logActivity(
  uid: string,
  actorEmail: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string
): Promise<void> {
  const id = generateSafeId('log');
  try {
    await setDoc(doc(db, 'activity_logs', id), {
      ownerId: uid,
      actorEmail: sanitizeStr(actorEmail, 200),
      action: sanitizeStr(action, 80),
      entityType: sanitizeStr(entityType, 50),
      entityId: sanitizeStr(entityId, 128),
      details: sanitizeStr(details, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activity_logs/${id}`);
  }
}

export async function createNotification(
  uid: string,
  type: NotificationItem['type'],
  title: string,
  message: string,
  orderId = ''
): Promise<void> {
  const id = generateSafeId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      ownerId: uid,
      type,
      title: sanitizeStr(title, 120),
      message: sanitizeStr(message, 300),
      orderId: sanitizeStr(orderId, 128),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export interface CreateOrderInput {
  ownerId: string;
  actorEmail: string;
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
  risk: RiskEvaluationResponse;
  subscription: Subscription;
}

export async function createOrderWithVerification(input: CreateOrderInput): Promise<Order> {
  const orderId = generateSafeId('ord');
  const tokenId = generateSafeId('vt');
  const otpCode = generateOtpCode();
  const otpHash = await hashOtp(otpCode, tokenId);
  const orderNumber = `ORD-${Math.floor(10000 + Math.random() * 89999)}`;
  const orderDate = new Date().toISOString().slice(0, 10);

  const initialVerificationStatus: VerificationStatus =
    input.risk.riskLevel === 'high' ? 'manual_review' : input.paymentMethod === 'Prepaid' ? 'confirmed' : 'pending';

  const orderDoc = {
    ownerId: input.ownerId,
    storeId: input.store.id,
    storeName: sanitizeStr(input.store.name, 100),
    orderNumber,
    customerName: sanitizeStr(input.customerName, 100),
    phone: sanitizeStr(input.phone, 25),
    address: sanitizeStr(input.address, 280),
    city: sanitizeStr(input.city, 80),
    productName: sanitizeStr(input.productName, 160),
    quantity: Math.max(1, Math.min(10000, Math.round(input.quantity))),
    orderValuePkr: Math.max(0, Math.round(input.orderValuePkr)),
    paymentMethod: input.paymentMethod,
    verificationStatus: initialVerificationStatus,
    deliveryStatus: 'awaiting_dispatch' as DeliveryStatus,
    courier: sanitizeStr(input.courier || input.store.defaultCourier, 50),
    trackingNumber: '',
    deliveryAttempts: 0,
    returnReason: '',
    riskScore: Math.max(0, Math.min(100, Math.round(input.risk.riskScore))),
    riskLevel: input.risk.riskLevel,
    riskConfidence: Math.max(0, Math.min(100, Math.round(input.risk.riskConfidence))),
    riskFactors: input.risk.riskFactors.slice(0, 10).map((f) => sanitizeStr(f, 200)),
    recommendedAction: sanitizeStr(input.risk.recommendedAction, 240),
    riskSource: input.risk.riskSource,
    verificationTokenId: tokenId,
    verificationCode: otpCode,
    orderDate,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      ...orderDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'verification_tokens', tokenId), {
      ownerId: input.ownerId,
      orderId,
      orderNumber,
      storeName: sanitizeStr(input.store.name, 100),
      productSummary: sanitizeStr(`${input.productName} × ${input.quantity}`, 180),
      orderValuePkr: orderDoc.orderValuePkr,
      city: orderDoc.city,
      maskedPhone: maskPhone(orderDoc.phone),
      otpHash,
      status: initialVerificationStatus === 'confirmed' ? 'confirmed' : 'pending',
      customerNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'subscriptions', input.ownerId), {
      ordersUsedThisMonth: input.subscription.ordersUsedThisMonth + 1,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  // Upsert customer reliability record
  const cleanPhone = normalizePakistaniPhone(input.phone).replace(/[^a-zA-Z0-9]/g, '') || generateSafeId('p');
  const customerId = `cust_${input.ownerId.slice(0, 8)}_${cleanPhone}`.slice(0, 120);
  try {
    const custRef = doc(db, 'customers', customerId);
    const custSnap = await getDoc(custRef);
    if (custSnap.exists()) {
      const prev = custSnap.data() as Customer;
      await updateDoc(custRef, {
        name: orderDoc.customerName,
        city: orderDoc.city,
        totalOrders: prev.totalOrders + 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(custRef, {
        ownerId: input.ownerId,
        name: orderDoc.customerName,
        phone: orderDoc.phone,
        city: orderDoc.city,
        totalOrders: 1,
        confirmedOrders: initialVerificationStatus === 'confirmed' ? 1 : 0,
        cancelledOrders: 0,
        deliveredOrders: 0,
        returnedOrders: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `customers/${customerId}`);
  }

  if (orderDoc.riskLevel === 'high') {
    await createNotification(
      input.ownerId,
      'high_risk',
      `High-Risk COD Flagged · ${orderNumber}`,
      `${orderDoc.customerName} (${orderDoc.city}) scored ${orderDoc.riskScore}/100. Hold dispatch for manual review.`,
      orderId
    );
  }

  await logActivity(
    input.ownerId,
    input.actorEmail,
    'ORDER_CREATED',
    'order',
    orderId,
    `Created ${orderNumber} (${orderDoc.paymentMethod} Rs. ${orderDoc.orderValuePkr})`
  );

  return { id: orderId, ...orderDoc };
}

export async function updateOrderFields(
  orderId: string,
  updates: Partial<Order>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function updateVerificationWorkflow(
  order: Order,
  newStatus: VerificationStatus,
  customerNote = ''
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      verificationStatus: newStatus,
      updatedAt: serverTimestamp(),
    });

    if (order.verificationTokenId && (newStatus === 'confirmed' || newStatus === 'cancelled')) {
      batch.update(doc(db, 'verification_tokens', order.verificationTokenId), {
        status: newStatus,
        customerNote: sanitizeStr(customerNote, 200),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    if (newStatus === 'confirmed') {
      await createNotification(
        order.ownerId,
        'order_confirmed',
        `Order Confirmed · ${order.orderNumber}`,
        `${order.customerName} confirmed COD delivery to ${order.city}. Ready for dispatch.`,
        order.id
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function updateDeliveryWorkflow(
  order: Order,
  deliveryStatus: DeliveryStatus,
  courier: string,
  trackingNumber: string,
  deliveryAttempts: number,
  returnReason: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      deliveryStatus,
      courier: sanitizeStr(courier, 50),
      trackingNumber: sanitizeStr(trackingNumber, 64),
      deliveryAttempts: Math.max(0, Math.min(20, deliveryAttempts)),
      returnReason: sanitizeStr(returnReason, 200),
      updatedAt: serverTimestamp(),
    });

    if (deliveryStatus === 'returned' || deliveryStatus === 'failed_attempt') {
      await createNotification(
        order.ownerId,
        'delivery_update',
        `${deliveryStatus === 'returned' ? 'RTO Returned' : 'Failed Delivery Attempt'} · ${order.orderNumber}`,
        `${order.courier} reported: ${returnReason || 'Delivery unsuccessful in ' + order.city}.`,
        order.id
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function removeOrder(order: Order, actorEmail: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'orders', order.id));
    if (order.verificationTokenId) {
      await deleteDoc(doc(db, 'verification_tokens', order.verificationTokenId)).catch(() => {});
    }
    await logActivity(
      order.ownerId,
      actorEmail,
      'ORDER_DELETED',
      'order',
      order.id,
      `Deleted order ${order.orderNumber}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${order.id}`);
  }
}

export async function createStoreRecord(
  uid: string,
  input: { name: string; city: string; domain: string; defaultCourier: string; codFeePkr: number }
): Promise<Store> {
  const storeId = generateSafeId('store');
  const payload = {
    ownerId: uid,
    name: sanitizeStr(input.name, 100),
    city: sanitizeStr(input.city, 80),
    domain: sanitizeStr(input.domain, 160),
    defaultCourier: sanitizeStr(input.defaultCourier, 50),
    codFeePkr: Math.max(0, Math.round(input.codFeePkr)),
    isActive: true,
  };
  try {
    await setDoc(doc(db, 'stores', storeId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: storeId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stores/${storeId}`);
  }
}

export async function updateBusinessSettings(
  uid: string,
  updates: Partial<Pick<Business, 'name' | 'defaultCourier' | 'autoRiskThreshold' | 'currency'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'businesses', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `businesses/${uid}`);
  }
}

export async function updateUserProfileRecord(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'activeStoreId'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function changeSubscriptionPlan(
  uid: string,
  actorEmail: string,
  planId: PlanId,
  paymentMethod: string
): Promise<Subscription> {
  const plan = SUBSCRIPTION_PLANS[planId];
  const txId = generateSafeId('tx');
  const referenceCode = `OS-${Date.now().toString().slice(-6)}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'subscriptions', uid), {
      planId: plan.id,
      planName: plan.name,
      pricePkr: plan.pricePkr,
      monthlyOrderLimit: plan.monthlyOrderLimit,
      storeLimit: plan.storeLimit,
      aiRiskEnabled: plan.aiRiskEnabled,
      aiAssistantEnabled: plan.aiAssistantEnabled,
      status: 'active',
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'payment_transactions', txId), {
      ownerId: uid,
      planId: plan.id,
      planName: plan.name,
      amountPkr: plan.pricePkr,
      paymentMethod: sanitizeStr(paymentMethod, 60),
      mode: 'sandbox_demo',
      referenceCode,
      status: 'recorded',
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    await createNotification(
      uid,
      'subscription',
      `Plan Updated to ${plan.name}`,
      `Subscription entitlements updated (${plan.monthlyOrderLimit.toLocaleString()} orders/mo, ${plan.storeLimit} store limit).`,
      ''
    );

    await logActivity(
      uid,
      actorEmail,
      'SUBSCRIPTION_CHANGED',
      'subscription',
      uid,
      `Switched to ${plan.name} (Rs. ${plan.pricePkr}/mo, ref ${referenceCode})`
    );

    const subSnap = await getDoc(doc(db, 'subscriptions', uid));
    return { id: subSnap.id, ...(subSnap.data() as Omit<Subscription, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `subscriptions/${uid}`);
  }
}

export async function getPublicVerificationToken(tokenId: string): Promise<VerificationToken | null> {
  try {
    const snap = await getDoc(doc(db, 'verification_tokens', tokenId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<VerificationToken, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `verification_tokens/${tokenId}`);
  }
}

export async function submitCustomerVerificationDecision(
  token: VerificationToken,
  decision: 'confirmed' | 'cancelled',
  customerNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'verification_tokens', token.id), {
      status: decision,
      customerNote: sanitizeStr(customerNote, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `verification_tokens/${token.id}`);
  }
}

export async function seedSamplePakistaniOrders(
  uid: string,
  actorEmail: string,
  store: Store,
  subscription: Subscription
): Promise<void> {
  const sampleSeed: Array<{
    customerName: string;
    phone: string;
    address: string;
    city: string;
    productName: string;
    quantity: number;
    orderValuePkr: number;
    paymentMethod: PaymentMethod;
    verificationStatus: VerificationStatus;
    deliveryStatus: DeliveryStatus;
    courier: string;
    trackingNumber: string;
    deliveryAttempts: number;
    returnReason: string;
    riskScore: number;
    riskLevel: 'low' | 'medium' | 'high';
    riskFactors: string[];
    recommendedAction: string;
    daysAgo: number;
  }> = [
    {
      customerName: 'Hamza Tariq',
      phone: '0300-4821934',
      address: 'House 42-B, Block K, Gulberg III',
      city: 'Lahore',
      productName: 'Premium Cotton Kurta Set',
      quantity: 2,
      orderValuePkr: 5800,
      paymentMethod: 'COD',
      verificationStatus: 'confirmed',
      deliveryStatus: 'delivered',
      courier: 'TCS Express',
      trackingNumber: 'TCS-77892014',
      deliveryAttempts: 1,
      returnReason: '',
      riskScore: 18,
      riskLevel: 'low',
      riskFactors: ['Valid Pakistani mobile format', 'Complete street & block address'],
      recommendedAction: 'Verified COD — dispatched via TCS Express.',
      daysAgo: 6,
    },
    {
      customerName: 'Bilal Ahmed',
      phone: '0312-9045',
      address: 'Near Main Bazar',
      city: 'Multan',
      productName: 'Wireless ANC Earbuds Pro',
      quantity: 3,
      orderValuePkr: 18900,
      paymentMethod: 'COD',
      verificationStatus: 'manual_review',
      deliveryStatus: 'awaiting_dispatch',
      courier: 'Leopards Courier',
      trackingNumber: '',
      deliveryAttempts: 0,
      returnReason: '',
      riskScore: 84,
      riskLevel: 'high',
      riskFactors: [
        'Phone number shorter than 11-digit PK format',
        'Incomplete address lacks house/street number',
        'High-value COD parcel (Rs. 18,900)',
      ],
      recommendedAction: 'Hold dispatch: confirm complete address and OTP via verification link.',
      daysAgo: 0,
    },
    {
      customerName: 'Ayesha Siddiqui',
      phone: '0333-2198475',
      address: 'Flat 8, Clifton Block 5, Boat Basin',
      city: 'Karachi',
      productName: 'Botanical Skincare Trio',
      quantity: 1,
      orderValuePkr: 4200,
      paymentMethod: 'COD',
      verificationStatus: 'link_sent',
      deliveryStatus: 'awaiting_dispatch',
      courier: 'Trax Logistics',
      trackingNumber: '',
      deliveryAttempts: 0,
      returnReason: '',
      riskScore: 39,
      riskLevel: 'medium',
      riskFactors: ['First-time COD buyer in Karachi', 'Awaiting confirmation link response'],
      recommendedAction: 'Send reminder for pending confirmation link before cutoff.',
      daysAgo: 1,
    },
    {
      customerName: 'Usman Farooq',
      phone: '0345-5582910',
      address: 'Street 14, Sector F-10/2',
      city: 'Islamabad',
      productName: 'Leather Messenger Bag',
      quantity: 1,
      orderValuePkr: 7450,
      paymentMethod: 'COD',
      verificationStatus: 'confirmed',
      deliveryStatus: 'out_for_delivery',
      courier: 'PostEx',
      trackingNumber: 'PX-4420193',
      deliveryAttempts: 1,
      returnReason: '',
      riskScore: 22,
      riskLevel: 'low',
      riskFactors: ['Buyer confirmed via link', 'Complete sector & street address'],
      recommendedAction: 'Out for delivery — monitor rider completion.',
      daysAgo: 2,
    },
    {
      customerName: 'Zainab Raza',
      phone: '0321-7712049',
      address: 'Chak 204 RB, Main Road',
      city: 'Faisalabad',
      productName: 'Embroidered Lawn 3-Piece',
      quantity: 2,
      orderValuePkr: 9600,
      paymentMethod: 'COD',
      verificationStatus: 'confirmed',
      deliveryStatus: 'returned',
      courier: 'Leopards Courier',
      trackingNumber: 'LEO-992104',
      deliveryAttempts: 3,
      returnReason: 'Phone switched off / unreachable after 3 attempts',
      riskScore: 54,
      riskLevel: 'medium',
      riskFactors: ['Rural/peri-urban route', 'Unreachable on rider call attempts'],
      recommendedAction: 'Require secondary contact number for Faisalabad outskirts.',
      daysAgo: 5,
    },
    {
      customerName: 'Saad Mahmood',
      phone: '0301-8834120',
      address: 'House 19, Askari XI',
      city: 'Rawalpindi',
      productName: 'Smart Fitness Watch S9',
      quantity: 1,
      orderValuePkr: 11200,
      paymentMethod: 'COD',
      verificationStatus: 'cancelled',
      deliveryStatus: 'awaiting_dispatch',
      courier: 'TCS Express',
      trackingNumber: '',
      deliveryAttempts: 0,
      returnReason: 'Customer cancelled via verification link before dispatch',
      riskScore: 68,
      riskLevel: 'high',
      riskFactors: ['Cancelled before shipment — saved Rs. 320 forward/RTO courier cost'],
      recommendedAction: 'Do not dispatch — order cancelled during verification.',
      daysAgo: 3,
    },
    {
      customerName: 'Maham Nadeem',
      phone: '0334-6091823',
      address: 'House 7-C, Model Town Link Road',
      city: 'Lahore',
      productName: 'Ceramic Hair Styler',
      quantity: 1,
      orderValuePkr: 6300,
      paymentMethod: 'Prepaid',
      verificationStatus: 'confirmed',
      deliveryStatus: 'delivered',
      courier: 'TCS Express',
      trackingNumber: 'TCS-77891102',
      deliveryAttempts: 1,
      returnReason: '',
      riskScore: 8,
      riskLevel: 'low',
      riskFactors: ['Prepaid via bank transfer', 'Verified Lahore address'],
      recommendedAction: 'Delivered smoothly.',
      daysAgo: 4,
    },
    {
      customerName: 'Kashif Ali',
      phone: '0308-9941207',
      address: 'Shop 4, Saddar Market',
      city: 'Peshawar',
      productName: 'Winter Fleece Hoodie Bundle',
      quantity: 4,
      orderValuePkr: 15600,
      paymentMethod: 'COD',
      verificationStatus: 'pending',
      deliveryStatus: 'awaiting_dispatch',
      courier: 'Trax Logistics',
      trackingNumber: '',
      deliveryAttempts: 0,
      returnReason: '',
      riskScore: 73,
      riskLevel: 'high',
      riskFactors: ['4-unit bulk COD order (Rs. 15,600)', 'Commercial market address without stall owner confirmation'],
      recommendedAction: 'Send OTP confirmation link before handing over to Trax.',
      daysAgo: 0,
    },
  ];

  const batch = writeBatch(db);
  for (let i = 0; i < sampleSeed.length; i += 1) {
    const item = sampleSeed[i];
    const orderId = generateSafeId('ord');
    const tokenId = generateSafeId('vt');
    const otpCode = generateOtpCode();
    const otpHash = await hashOtp(otpCode, tokenId);
    const orderNumber = `ORD-${2401 + i}`;
    const dt = new Date();
    dt.setDate(dt.getDate() - item.daysAgo);
    const orderDate = dt.toISOString().slice(0, 10);

    batch.set(doc(db, 'orders', orderId), {
      ownerId: uid,
      storeId: store.id,
      storeName: store.name,
      orderNumber,
      customerName: item.customerName,
      phone: item.phone,
      address: item.address,
      city: item.city,
      productName: item.productName,
      quantity: item.quantity,
      orderValuePkr: item.orderValuePkr,
      paymentMethod: item.paymentMethod,
      verificationStatus: item.verificationStatus,
      deliveryStatus: item.deliveryStatus,
      courier: item.courier,
      trackingNumber: item.trackingNumber,
      deliveryAttempts: item.deliveryAttempts,
      returnReason: item.returnReason,
      riskScore: item.riskScore,
      riskLevel: item.riskLevel,
      riskConfidence: 88,
      riskFactors: item.riskFactors,
      recommendedAction: item.recommendedAction,
      riskSource: 'rules',
      verificationTokenId: tokenId,
      verificationCode: otpCode,
      orderDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'verification_tokens', tokenId), {
      ownerId: uid,
      orderId,
      orderNumber,
      storeName: store.name,
      productSummary: `${item.productName} × ${item.quantity}`,
      orderValuePkr: item.orderValuePkr,
      city: item.city,
      maskedPhone: maskPhone(item.phone),
      otpHash,
      status:
        item.verificationStatus === 'confirmed'
          ? 'confirmed'
          : item.verificationStatus === 'cancelled'
          ? 'cancelled'
          : 'pending',
      customerNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'subscriptions', uid), {
    ordersUsedThisMonth: subscription.ordersUsedThisMonth + sampleSeed.length,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await createNotification(
      uid,
      'high_risk',
      '2 High-Risk COD Orders Flagged',
      'Orders ORD-2402 (Multan) and ORD-2408 (Peshawar) require buyer verification before dispatch.',
      ''
    );
    await logActivity(
      uid,
      actorEmail,
      'SAMPLE_DATA_LOADED',
      'orders',
      store.id,
      'Loaded 8 realistic Pakistani COD sample orders'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'orders');
  }
}
