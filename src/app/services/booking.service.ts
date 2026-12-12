import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Availability {
  /** Nights already taken, as YYYY-MM-DD. A night is the date you sleep there. */
  occupied: string[];
  /** False when Booking.com could not be read: dates shown may be incomplete. */
  complete: boolean;
  pricePerNight: number;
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

/** Reads the server's { message } so the guest sees why, not a status code. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Could not reach the booking service. Check your connection and try again.';
    // Only trust messages from our API ({ code, message }); a parse error or an
    // HTML page from a missing backend must not be shown to guests.
    if (error.status >= 400 && typeof error.error?.code === 'string' && typeof error.error?.message === 'string') {
      return error.error.message;
    }
    if (error.status === 200 || error.status === 404) return 'Online booking is not available right now. Write to us below to book.';
  }
  return fallback;
}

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
