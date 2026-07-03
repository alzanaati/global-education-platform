import { Injectable } from '@nestjs/common';

/** DI token for the active payment provider. */
export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface PaymentIntent {
  ref: string;
}

/**
 * Payment provider seam. Swap {@link ManualPaymentProvider} for a Stripe/PayPal
 * adapter (same interface) in production; the order state machine and the
 * confirm/webhook flow stay unchanged.
 */
export interface PaymentProvider {
  readonly name: string;
  createIntent(params: {
    orderId: string;
    amountCents: number;
    currency: string;
  }): Promise<PaymentIntent>;
}

/**
 * Offline / manual (invoice) provider. Produces a deterministic reference; the
 * order is completed by the confirm endpoint (which a real PSP webhook calls).
 */
@Injectable()
export class ManualPaymentProvider implements PaymentProvider {
  readonly name = 'manual';

  createIntent(params: { orderId: string }): Promise<PaymentIntent> {
    return Promise.resolve({ ref: `manual_${params.orderId}` });
  }
}
