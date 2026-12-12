import { Component, ElementRef, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CalendarComponent, DateRange } from '../calendar/calendar.component';
import { PaymentComponent } from '../payment/payment.component';
import { GuestDetails, UserInfoComponent } from '../user-info/user-info.component';
import { Availability, Booking, BookingService, errorMessage } from '../services/booking.service';
import { EmailService } from '../services/email.service';
import { formatDate, formatEuros, nightsBetween } from '../services/dates';

type Step = 'dates' | 'details' | 'payment' | 'done';

@Component({
  selector: 'app-prenotazione',
  standalone: true,
  imports: [CalendarComponent, UserInfoComponent, PaymentComponent],
  templateUrl: './prenotazione.component.html',
  styleUrls: ['./prenotazione.component.css'],
})
export class PrenotazioneComponent implements OnInit {
  private readonly bookingService = inject(BookingService);
  private readonly emailService = inject(EmailService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly steps: { id: Step; label: string }[] = [
    { id: 'dates', label: 'Dates' },
    { id: 'details', label: 'Your details' },
    { id: 'payment', label: 'Payment' },
  ];

  step: Step = 'dates';

  availability: Availability | null = null;
  occupied: ReadonlySet<string> = new Set();
  loadError = '';

  checkIn: string | null = null;
  checkOut: string | null = null;
  guests = 2;
  guest: GuestDetails | null = null;

  /** Total in cents as set by the server, once payment has started. */
  serverTotal: number | null = null;
  confirming = false;
  confirmError = '';
  booking: Booking | null = null;

  readonly formatDate = formatDate;

  ngOnInit(): void {
    if (this.isBrowser) this.loadAvailability();
  }

  async loadAvailability(): Promise<void> {
    this.loadError = '';
    try {
      this.availability = await this.bookingService.availability();
      this.occupied = new Set(this.availability.occupied);
      this.guests = Math.min(this.guests, this.availability.maxGuests);
    } catch (error) {
      this.loadError = errorMessage(error, 'Availability could not be loaded.');
    }
  }

  get stepIndex(): number {
    return this.steps.findIndex(s => s.id === this.step);
  }

  get nights(): number {
    return this.checkIn && this.checkOut ? nightsBetween(this.checkIn, this.checkOut) : 0;
  }

  get totalLabel(): string {
    if (this.serverTotal !== null) return formatEuros(this.serverTotal);
    if (!this.availability || !this.nights) return '';
    return formatEuros(this.nights * this.availability.pricePerNight * 100);
  }

  get pricePerNightLabel(): string {
    return this.availability ? formatEuros(this.availability.pricePerNight * 100) : '';
  }

  get datesChosen(): boolean {
    return !!this.checkIn && !!this.checkOut;
  }

  onRange(range: DateRange): void {
    this.checkIn = range.checkIn;
    this.checkOut = range.checkOut;
  }

  changeGuests(delta: number): void {
    const max = this.availability?.maxGuests ?? 4;
    this.guests = Math.min(max, Math.max(1, this.guests + delta));
  }

  go(step: Step): void {
    if (step === 'details' && !this.datesChosen) return;
    if (step === 'payment' && !this.guest) return;
    if (step !== 'payment') this.serverTotal = null;
    this.step = step;
    // Keep the top of the panel in view when the content above it changes size.
    if (this.isBrowser) {
      queueMicrotask(() => this.host.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  onDetails(details: GuestDetails): void {
    this.guest = details;
    this.go('payment');
  }

  async onPaid(event: { paymentIntentId: string }): Promise<void> {
    const guest = this.guest!;
    const name = `${guest.firstName} ${guest.lastName}`;
    this.step = 'done';
    this.confirming = true;
    this.confirmError = '';
    try {
      this.booking = await this.bookingService.confirm(event.paymentIntentId, name, guest.email);
    } catch (error) {
      this.confirmError = errorMessage(error,
        'Your payment went through, but we could not record the booking automatically. We have your payment and will confirm by email.');
    } finally {
      this.confirming = false;
    }
    this.notifyHost(event.paymentIntentId, name, guest);
  }

  /** Best effort: the booking is already stored on the server either way. */
  private notifyHost(paymentId: string, name: string, guest: GuestDetails): void {
    const lines = [
      this.booking?.testMode ? 'TEST BOOKING (Stripe test mode, no money taken)' : 'New direct booking',
      '',
      `Guest: ${name} <${guest.email}>`,
      `Guests: ${this.guests}`,
      `Check-in: ${formatDate(this.checkIn)}`,
      `Check-out: ${formatDate(this.checkOut)} (${this.nights} night${this.nights === 1 ? '' : 's'})`,
      `Paid: ${this.totalLabel}`,
      `Stripe payment: ${paymentId}`,
      guest.notes ? `\nNotes from the guest:\n${guest.notes}` : '',
      this.confirmError ? `\nATTENTION: ${this.confirmError}` : '',
    ];
    this.emailService.sendEmail(name, guest.email, lines.join('\n'))
      .catch(error => console.error('Booking email to host failed:', error));
  }

  startOver(): void {
    this.checkIn = this.checkOut = null;
    this.guest = null;
    this.booking = null;
    this.serverTotal = null;
    this.confirmError = '';
    this.step = 'dates';
    this.loadAvailability();
  }
}
