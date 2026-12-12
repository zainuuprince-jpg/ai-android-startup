export type PlanId = 'free' | 'starter' | 'professional' | 'business';

export type PaymentMethod = 'COD' | 'Prepaid';

export type VerificationStatus =
  | 'pending'
  | 'link_sent'
  | 'confirmed'
  | 'cancelled'
  | 'manual_review';

export type DeliveryStatus =
  | 'awaiting_dispatch'
  | 'dispatched'
  | 'out_for_delivery'
  | 'delivered'
  | 'failed_attempt'
  | 'returned';

export type RiskLevel = 'low' | 'medium' | 'high';

export type AppScreen =
  | 'dashboard'
  | 'orders'
  | 'order_details'
  | 'add_order'
  | 'risk_analysis'
  | 'verification'
  | 'delivery'
  | 'analytics'
  | 'ai_assistant'
  | 'notifications'
  | 'subscription'
  | 'payment_history'
  | 'stores'
  | 'profile'
  | 'settings';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  role: 'owner' | 'manager';
  activeStoreId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Business {
  id: string;
  ownerId: string;
  name: string;
  country: string;
  currency: 'PKR' | 'USD' | 'AED';
  defaultCourier: string;
  autoRiskThreshold: number;
  smsProviderStatus: 'unconfigured' | 'configured';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Store {
  id: string;
  ownerId: string;
  name: string;
  city: string;
  domain: string;
  defaultCourier: string;
  codFeePkr: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  city: string;
  totalOrders: number;
  confirmedOrders: number;
  cancelledOrders: number;
  deliveredOrders: number;
  returnedOrders: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Order {
  id: string;
  ownerId: string;
  storeId: string;
  storeName: string;
  orderNumber: string;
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
  riskLevel: RiskLevel;
  riskConfidence: number;
  riskFactors: string[];
  recommendedAction: string;
  riskSource: 'rules' | 'gemini_ai';
  verificationTokenId: string;
  verificationCode: string;
  orderDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VerificationToken {
  id: string;
  ownerId: string;
  orderId: string;
  orderNumber: string;
  storeName: string;
  productSummary: string;
  orderValuePkr: number;
  city: string;
  maskedPhone: string;
  otpHash: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  customerNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  type: 'high_risk' | 'verification_pending' | 'order_confirmed' | 'delivery_update' | 'subscription';
  title: string;
  message: string;
  orderId: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface Subscription {
  id: string;
  ownerId: string;
  planId: PlanId;
  planName: string;
  pricePkr: number;
  monthlyOrderLimit: number;
  ordersUsedThisMonth: number;
  storeLimit: number;
  aiRiskEnabled: boolean;
  aiAssistantEnabled: boolean;
  status: 'active' | 'trial' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentTransaction {
  id: string;
  ownerId: string;
  planId: PlanId;
  planName: string;
  amountPkr: number;
  paymentMethod: string;
  mode: 'sandbox_demo' | 'live';
  referenceCode: string;
  status: 'recorded' | 'paid' | 'failed';
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt?: unknown;
}

export interface SubscriptionPlanConfig {
  id: PlanId;
  name: string;
  audience: string;
  pricePkr: number;
  monthlyOrderLimit: number;
  storeLimit: number;
  aiRiskEnabled: boolean;
  aiAssistantEnabled: boolean;
  teamSeats: number;
  features: string[];
}

export interface RiskEvaluationResponse {
  riskScore: number;
  riskLevel: RiskLevel;
  riskConfidence: number;
  riskFactors: string[];
  recommendedAction: string;
  riskSource: 'rules' | 'gemini_ai';
}
