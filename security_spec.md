# OrderSure Security Specification

## 1. Data Invariants
1. Every business, store, customer, order, notification, subscription, payment transaction, and activity log belongs to a single verified `ownerId` matching `request.auth.uid`.
2. Users cannot assign themselves an elevated role or modify `ownerId` or `createdAt` after document creation.
3. All `createdAt` and `updatedAt` timestamps must strictly equal `request.time` (server timestamps).
4. All document IDs and foreign-key IDs must pass `isValidId()` (`^[a-zA-Z0-9_-]+$`, max length 128) to prevent path poisoning.
5. `verification_tokens` never stores customer street address, full phone number, or email; unauthenticated link holders can only `get` a single known token and transition `status` once from `pending` to `confirmed` or `cancelled` when providing the matching `otpCode`.
6. `activity_logs` and `payment_transactions` are append-only (no client updates or deletes).
7. Unbounded arrays are prohibited; `orders.riskFactors` is strictly capped at `<= 10` strings.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Order Create**: Authenticated user A submits `orders` with `ownerId: "user_B"`.
2. **Self-Admin / Role Escalation**: User creates `/users/{uid}` with `role: "admin"` instead of `"owner"` or `"manager"`.
3. **Timestamp Backdating**: User submits `createdAt` as a client ISO string or past timestamp instead of `serverTimestamp()`.
4. **Shadow Field Injection**: User submits `orders` create/update with an unlisted field `isBypassed: true`.
5. **Cross-Tenant Order Read/List**: User A queries `orders` without `where('ownerId', '==', uid)` or requests `orders/order_of_user_B`.
6. **Unverified Email Write**: User with `request.auth.token.email_verified == false` attempts to create an order.
7. **ID Poisoning**: User attempts to write `/orders/../../admin` or a 500-char ID string.
8. **Array Exhaustion**: User creates an order with 50 items in `riskFactors`.
9. **Immutable Owner Tampering**: User updates an existing order attempting to change `ownerId` or `createdAt`.
10. **Verification Token Enumeration**: Unauthenticated or cross-tenant user attempts `list` on `/verification_tokens`.
11. **Verification OTP Bypass**: Unauthenticated customer attempts to update `verification_tokens/{tokenId}` with wrong `otpCode` or after status is already `confirmed`.
12. **Audit Log Tampering**: User attempts to `update` or `delete` an `/activity_logs/{logId}` document.
