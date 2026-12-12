import { AppError } from '../common/AppError';
import { Result } from '../common/Result';
import { MonthlyStat, Payment, PaymentStatus } from '../entities/Finance';

export interface CreatePaymentInput {
  readonly studentId: string;
  readonly amount: number;
  readonly month: string;
  readonly status?: PaymentStatus;
  readonly paymentMethod?: string | null;
  readonly notes?: string | null;
  readonly recordedBy?: string | null;
}

export interface IFinanceRepository {
  listPayments(month?: string): Promise<Result<readonly Payment[], AppError>>;
  createPayment(input: CreatePaymentInput): Promise<Result<Payment, AppError>>;
  updatePaymentStatus(id: string, status: PaymentStatus): Promise<Result<Payment, AppError>>;
  listMonthlyStats(): Promise<Result<readonly MonthlyStat[], AppError>>;
}
