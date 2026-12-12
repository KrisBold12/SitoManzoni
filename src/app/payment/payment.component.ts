import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild, inject } from '@angular/core';
import { Stripe, StripeElements, loadStripe } from '@stripe/stripe-js';
import { BookingService, Stay, errorMessage } from '../services/booking.service';
import { formatEuros } from '../services/dates';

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
  private stripe: Stripe | null = null;
  private elements: StripeElements | null = null;
  private destroyed = false;

  amountLabel = '';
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
      this.amountLabel = formatEuros(start.amount);
      this.total.emit(start.amount);
      this.elements = stripe.elements({
        clientSecret: start.clientSecret,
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
      this.error = errorMessage(error, 'The payment form could not be loaded. Refresh the page and try again.');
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
      this.error = error.message ?? 'The payment did not go through. Check your card details and try again.';
    } else if (paymentIntent?.status === 'succeeded') {
      this.paid.emit({ paymentIntentId: paymentIntent.id });
    } else {
      this.error = 'The payment is still processing. Do not pay again: we will email you once it completes.';
    }
  }
}
