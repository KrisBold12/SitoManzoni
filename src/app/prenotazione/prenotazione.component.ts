import { Component } from '@angular/core';
import { UserInfoComponent } from '../user-info/user-info.component';
import { trigger, transition, style, animate } from '@angular/animations';
import { CalendarComponent } from '../calendar/calendar.component';
import { CommonModule } from '@angular/common';
import { PaymentComponent } from '../payment/payment.component';

@Component({
  selector: 'app-prenotazione',
  templateUrl: './prenotazione.component.html',
  styleUrls: ['./prenotazione.component.css'],
  standalone: true,
  imports: [
    UserInfoComponent,
    CalendarComponent,
    CommonModule,
    PaymentComponent
  ],
  animations: [
    trigger('fade', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('300ms ease-out', style({ opacity: 1 }))
      ])
    ])
  ]
})
export class PrenotazioneComponent {
  numberOfGuests = 1;
  datesSelected = false;
  checkInDate: string | null = null;
  checkOutDate: string | null = null;
  showUserInfo = false;
  showPayment = false;
  userInfoData: any = null; // Per salvare i dati utente

  currentStep: 'calendar' | 'userinfo' | 'summary' | 'payment' = 'calendar';

  amountToPay = 100; // Per salvare l'importo calcolato

  // Nuove proprietà per gestire risultato pagamento
  paymentDone = false;
  paymentSuccess = false;

  onDateSelection(event: { valid: boolean, checkInDate: string | null, checkOutDate: string | null }) {
    this.datesSelected = event.valid;
    this.checkInDate = event.checkInDate;
    this.checkOutDate = event.checkOutDate;
  }

  userInfo() {
    this.currentStep = 'userinfo';
  }

  calendar() {
    this.currentStep = 'calendar';
    // reset stato pagamento se torni allo step 1
    this.paymentDone = false;
    this.paymentSuccess = false;
  }

  summary() {
    this.currentStep = 'summary';
  }

  payment() {
    this.currentStep = 'payment';
    this.paymentDone = false;
    this.paymentSuccess = false;
  }

  onUserFormSubmitted(event: {
    formData: any;
    fileName: string;
    fileUrl: string;
  }) {
    this.userInfoData = event;
    this.summary();
  }

  onPaymentResult(event: { success: boolean }) {
    this.paymentDone = true;
    this.paymentSuccess = event.success;

    setTimeout(() => {
      if (this.paymentSuccess) {
        this.calendar();  // Torna allo step 1 (calendar) dopo 5 secondi
      } else {
        this.payment();   // Torna allo step 4 (payment) dopo 5 secondi
      }
    }, 3500);
  }
}
