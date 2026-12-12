import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild, inject } from '@angular/core';
import { Stripe, StripeElements, loadStripe } from '@stripe/stripe-js';
import { BookingService, Stay, errorMessage } from '../services/booking.service';
import { formatEuros } from '../services/dates';
import { I18nService } from '../services/i18n.service';

/**
 * Starts a payment on the server (which sets the price), shows Stripe's card
 * form and emits the payment id once the charge has gone through.
 * Rendered in the browser only (inside @defer).
 */
@Component({
  selector: 'app-payment',
  standalone: true,
  templateUrl: './payment.component.html',
  styleUrls: ['./payment.component.css'],
})
export class PaymentComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) stay!: Stay;
  @Input() email = '';
  @Output() paid = new EventEmitter<{ paymentIntentId: string }>();
  @Output() total = new EventEmitter<number>();

  @ViewChild('element', { static: true }) elementHost!: ElementRef<HTMLElement>;

  private readonly booking = inject(BookingService);
  readonly i = inject(I18nService);
  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;
  private destroyed = false;

  /** Total in cents once the server has priced the stay. */
  amount: number | null = null;

  get amountLabel(): string {
    return this.amount === null ? '' : formatEuros(this.amount, this.i.locale);
  }
  testMode = false;
  ready = false;
  paying = false;
  error = '';
  /** The payment could not even start: retrying the form won't help. */
  fatal = false;

  async ngAfterViewInit(): Promise<void> {
    try {
      // The server picks the key, so dev uses Stripe test mode and master live mode.
      const start = await this.booking.startPayment(this.stay);
      const stripe = await loadStripe(start.publishableKey);
      if (this.destroyed) return;
      this.testMode = start.testMode;
      if (!stripe) throw new Error('Stripe did not load');

      this.stripe = stripe;
      this.amount = start.amount;
      this.total.emit(start.amount);
      this.elements = stripe.elements({
        clientSecret: start.clientSecret,
        locale: this.i.lang(),
        appearance: {
          theme: 'stripe',
          variables: {
            colorPrimary: '#2f6e66',
            colorText: '#1f2c33',
            colorDanger: '#a3372b',
            fontFamily: '"Instrument Sans", system-ui, sans-serif',
            borderRadius: '6px',
          },
        },
        fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600&display=swap' }],
      });
      const element = this.elements.create('payment', {
        defaultValues: { billingDetails: { email: this.email } },
      });
      element.on('ready', () => (this.ready = true));
      element.mount(this.elementHost.nativeElement);
    } catch (error) {
      this.fatal = true;
      this.error = errorMessage(error, this.i, 'pay.loadFailed');
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  async pay(): Promise<void> {
    if (!this.stripe || !this.elements || this.paying) return;
    this.paying = true;
    this.error = '';

    const { error, paymentIntent } = await this.stripe.confirmPayment({
      elements: this.elements,
      confirmParams: { return_url: window.location.href },
      redirect: 'if_required',
    });

    this.paying = false;
    if (error) {
      // Card problems come with a message meant for the cardholder.
      // Stripe already localises these (elements locale above).
      this.error = error.message ?? this.i.t('pay.failed');
    } else if (paymentIntent?.status === 'succeeded') {
      this.paid.emit({ paymentIntentId: paymentIntent.id });
    } else {
      this.error = this.i.t('pay.processing');
    }
  }
}
