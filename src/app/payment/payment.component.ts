import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges
} from '@angular/core';
import {
  loadStripe,
  Stripe,
  StripeElements,
  StripePaymentRequestButtonElement
} from '@stripe/stripe-js';

@Component({
  selector: 'app-payment',
  templateUrl: './payment.component.html',
  styleUrls: ['./payment.component.css']
})
export class PaymentComponent implements OnChanges {
  @Input() amount: number = 0; // in centesimi
  @Output() paymentSuccess = new EventEmitter<any>();

  stripe: Stripe | null = null;
  elements: StripeElements | null = null;
  prButton: StripePaymentRequestButtonElement | null = null;
  paymentRequest: any;

  async ngOnChanges(changes: SimpleChanges) {
    if (changes['amount']) {
      await this.setupStripe();
    }
  }

  private async setupStripe() {
    this.stripe = this.stripe || await loadStripe('pk_test_XXXXXXXXXXXXXXXX');
    if (!this.stripe) throw new Error('Stripe non inizializzato');

    this.paymentRequest = this.stripe.paymentRequest({
      country: 'IT',
      currency: 'eur',
      total: {
        label: 'Totale',
        amount: this.amount,
      }
    });

    this.paymentRequest.on('paymentmethod', async (event: any) => {
      try {
        const res = await fetch('http://localhost:4242/create-payment-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: this.amount })
        });

        const { clientSecret } = await res.json();

        const { error, paymentIntent } = await this.stripe!.confirmCardPayment(
          clientSecret,
          { payment_method: event.paymentMethod.id },
          { handleActions: false }
        );

        if (error) {
          event.complete('fail');
        } else {
          event.complete('success');
          if (paymentIntent.status === 'requires_action') {
            await this.stripe!.confirmCardPayment(clientSecret);
          }
          this.paymentSuccess.emit({
            status: 'success',
            paymentIntentId: paymentIntent.id,
            amount: this.amount,
            timestamp: new Date()
          });
        }
      } catch (err) {
        console.error(err);
        event.complete('fail');
      }
    });

    const container = document.getElementById('payment-request-button');
    if (container) container.innerHTML = '';

    this.elements = this.stripe.elements();
    const prButton = this.elements.create('paymentRequestButton', {
      paymentRequest: this.paymentRequest,
    });

    const result = await this.paymentRequest.canMakePayment();
    if (result) {
      prButton.mount('#payment-request-button');
    } else if (container) {
      container.style.display = 'none';
    }

    this.prButton = prButton;
  }
}
