import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { loadStripe, Stripe, StripeElements } from '@stripe/stripe-js';

@Component({
  selector: 'app-payment',
  templateUrl: './payment.component.html',
  styleUrls: ['./payment.component.css'],
  standalone: true,
  imports: [CommonModule],
})
export class PaymentComponent implements OnChanges {
  @Input() amount!: number;
  @Output() paymentResult = new EventEmitter<{ success: boolean }>();

  stripe!: Stripe | null;
  elements!: StripeElements;
  clientSecret!: string;
  errorMessage: string = '';
  loading: boolean = false;

  async ngOnChanges(changes: SimpleChanges) {
    if (changes['amount'] && this.amount) {
      // Carica Stripe solo se non è stato già caricato
      if (!this.stripe) {
        this.stripe = await loadStripe('pk_test_51RRE7rHDXzjX0xyO3Xf4Un1ETObgFUExDMjjDt8ccSdB0zz0mdLOVRzyxYpehs3DSJzVFedUbvZUy2u6lMHtbM9Q00R30PKFC1');
      }

      // Ora puoi creare il PaymentIntent
      await this.createPaymentIntent();
    }
  }

  async createPaymentIntent() {
    try {
      console.log('🧾 Sto per inviare al backend amount:', this.amount);

      const res = await fetch('http://localhost:3000/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: this.amount }),
      });

      const data = await res.json();
      console.log('📬 Risposta dal backend:', data);

      if (!res.ok || !data.clientSecret) {
        throw new Error(data.error || 'ClientSecret non ricevuta');
      }

      this.clientSecret = data.clientSecret;

      if (this.stripe) {
        this.elements = this.stripe.elements({ clientSecret: this.clientSecret });
        const paymentElement = this.elements.create('payment');
        paymentElement.mount('#payment-element');
        console.log('✅ Payment Element montato');
      }
    } catch (err: any) {
      console.error('❌ Errore nella creazione del pagamento:', err);
      this.errorMessage = err.message || 'Errore nella creazione del pagamento';
    }
  }

  async handlePayment() {
    if (!this.stripe || !this.elements) return;

    this.loading = true;

    const { error } = await this.stripe.confirmPayment({
      elements: this.elements,
      confirmParams: {
        return_url: window.location.href,
      },
      redirect: 'if_required',
    });

    this.loading = false;

    if (error) {
      this.errorMessage = error.message || 'Errore nel pagamento';
      this.paymentResult.emit({ success: false });
    } else {
      this.errorMessage = '';
      console.log('✅ Pagamento completato con successo');
      this.paymentResult.emit({ success: true });
    }
  }
}
