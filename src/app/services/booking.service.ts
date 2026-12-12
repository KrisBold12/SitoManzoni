import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { I18nService, MessageKey } from './i18n.service';

export interface Availability {
  /** Nights already taken, as YYYY-MM-DD. A night is the date you sleep there. */
  occupied: string[];
  /** False when Booking.com could not be read: dates shown may be incomplete. */
  complete: boolean;
  /** Euros per night for days without their own price. */
  basePrice: number;
  /** Days with their own price in euros, from today for about 18 months. */
  prices: Record<string, number>;
  maxGuests: number;
  maxNights: number;
  today: string;
  /** False when the Stripe keys are not set for this deployment. */
  paymentsEnabled: boolean;
}

export interface Stay {
  checkIn: string;
  checkOut: string;
  guests: number;
}

export interface PaymentStart extends Stay {
  nights: number;
  amount: number;
  paymentIntentId: string;
  clientSecret: string;
  /** Stripe publishable key for this deployment (test on dev, live on master). */
  publishableKey: string;
  testMode: boolean;
}

export interface Booking {
  bookingId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  amount: number;
  testMode: boolean;
}

/**
 * Turns an API failure into a message in the visitor's language. The API's
 * { code } picks the text; parse errors or an HTML page from a missing backend
 * are never shown as-is.
 */
export function errorMessage(error: unknown, i18n: I18nService, fallback: MessageKey): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return i18n.t('err.network');
    const key = `err.${error.error?.code}`;
    if (error.status >= 400 && key in ERROR_KEYS) return i18n.t(key as MessageKey);
    if (error.status === 200 || error.status === 404) return i18n.t('err.unavailable');
  }
  return i18n.t(fallback);
}

const ERROR_KEYS = Object.fromEntries(
  ['INVALID_DATES', 'CHECKIN_TOO_SOON', 'INVALID_RANGE', 'STAY_TOO_LONG', 'INVALID_GUESTS', 'AVAILABILITY_UNKNOWN',
    'DATES_TAKEN', 'PAYMENT_START_FAILED', 'PAYMENTS_NOT_CONFIGURED', 'PAYMENT_NOT_COMPLETED',
    'DATES_TAKEN_AFTER_PAYMENT', 'SERVER_ERROR'].map(code => [`err.${code}`, true]),
);

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiBaseUrl}/api`;

  availability(): Promise<Availability> {
    return firstValueFrom(this.http.get<Availability>(`${this.api}/availability`));
  }

  startPayment(stay: Stay): Promise<PaymentStart> {
    return firstValueFrom(this.http.post<PaymentStart>(`${this.api}/bookings/payment-intent`, stay));
  }

  confirm(paymentIntentId: string, guestName: string, guestEmail: string): Promise<Booking> {
    return firstValueFrom(
      this.http.post<Booking>(`${this.api}/bookings/confirm`, { paymentIntentId, guestName, guestEmail }),
    );
  }
}
