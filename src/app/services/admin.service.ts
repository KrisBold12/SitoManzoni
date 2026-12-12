import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AdminPrices {
  basePrice: number;
  /** Days with their own price in euros. */
  prices: Record<string, number>;
  occupied: string[];
  today: string;
}

/** Calls for the admin page. The session lives in an HttpOnly cookie. */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiBaseUrl}/api/admin`;
  private readonly options = { withCredentials: true };

  async session(): Promise<boolean> {
    const res = await firstValueFrom(this.http.get<{ loggedIn: boolean }>(`${this.api}/session`, this.options));
    return res.loggedIn;
  }

  async login(password: string): Promise<void> {
    await firstValueFrom(this.http.post(`${this.api}/login`, { password }, this.options));
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post(`${this.api}/logout`, {}, this.options));
  }

  prices(): Promise<AdminPrices> {
    return firstValueFrom(this.http.get<AdminPrices>(`${this.api}/prices`, this.options));
  }

  /** price null puts the days back on the base price. */
  setPrices(dates: string[], price: number | null): Promise<AdminPrices> {
    return firstValueFrom(this.http.post<AdminPrices>(`${this.api}/prices`, { dates, price }, this.options));
  }

  setBasePrice(basePrice: number): Promise<AdminPrices> {
    return firstValueFrom(this.http.post<AdminPrices>(`${this.api}/prices`, { basePrice }, this.options));
  }
}
