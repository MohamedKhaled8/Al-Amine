import { Profile } from '@domain/entities/Profile';

export interface AuthSessionDTO {
  readonly userId: string;
  readonly accessToken: string;
  readonly expiresAt: number | null;
  readonly profile: Profile | null;
}

export interface PaginationDTO {
  readonly page: number;
  readonly pageSize: number;
}

export interface PaginatedResultDTO<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}
