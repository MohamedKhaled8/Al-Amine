export enum PaymentStatus {
  PAID = 'paid',
  PENDING = 'pending',
  OVERDUE = 'overdue',
  CANCELLED = 'cancelled',
}

export interface Payment {
  readonly id: string;
  readonly studentId: string;
  readonly amount: number;
  readonly currency: string;
  readonly month: string;
  readonly status: PaymentStatus;
  readonly paidAt: string | null;
  readonly paymentMethod: string | null;
  readonly notes: string | null;
  readonly recordedBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MonthlyStat {
  readonly id: string;
  readonly month: string;
  readonly revenue: number;
  readonly expenses: number;
  readonly attendanceRate: number;
  readonly activeStudents: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}
