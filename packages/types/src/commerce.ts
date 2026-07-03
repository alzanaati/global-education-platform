import { type OrderStatus } from './enums.js';

export interface OrderDto {
  id: string;
  courseId: string;
  amountCents: number;
  currency: string;
  status: OrderStatus;
  provider: string;
  paidAt: string | null;
  createdAt: string;
  course: { id: string; title: string; slug: string } | null;
}

/** Result of initiating checkout for a course. */
export interface CheckoutResult {
  /** True when access was granted immediately (free course or completed). */
  enrolled: boolean;
  /** The pending/paid order, or null for a free enrollment. */
  order: OrderDto | null;
  /** Payment intent reference the client uses to complete payment at the PSP. */
  payment: { provider: string; ref: string } | null;
}
