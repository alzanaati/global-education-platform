import { Module } from '@nestjs/common';

import { EnrollmentModule } from '@/modules/enrollment/enrollment.module';
import { NotificationModule } from '@/modules/notification/notification.module';

import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { ManualPaymentProvider, PAYMENT_PROVIDER } from './payment-provider';

/**
 * Commerce: course checkout & orders. The active {@link PAYMENT_PROVIDER} is
 * the manual/offline provider; swap in a Stripe adapter for card payments.
 */
@Module({
  imports: [EnrollmentModule, NotificationModule],
  controllers: [OrdersController],
  providers: [OrdersService, { provide: PAYMENT_PROVIDER, useClass: ManualPaymentProvider }],
  exports: [OrdersService],
})
export class CommerceModule {}
