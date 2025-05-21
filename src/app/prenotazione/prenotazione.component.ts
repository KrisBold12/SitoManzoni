import { Component } from '@angular/core';
import { UserInfoComponent } from '../user-info/user-info.component';
import { trigger, transition, style, animate } from '@angular/animations';
import { CalendarComponent } from '../calendar/calendar.component';
import { CommonModule } from '@angular/common';
import { PaymentComponent } from '../payment/payment.component';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { EmailService } from '../services/email.service';

@Component({
  selector: 'app-prenotazione',
  templateUrl: './prenotazione.component.html',
  styleUrls: ['./prenotazione.component.css'],
  standalone: true,
  imports: [
    UserInfoComponent,
    CalendarComponent,
    CommonModule,
    PaymentComponent,
    HttpClientModule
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

  constructor(private http: HttpClient, private emailService: EmailService) {}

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
        //this.updateIcal(); // Aggiorna l'ICS
        this.sendConfirmationEmail(); // Invia email di conferma
        this.calendar();  // Torna allo step 1 (calendar) dopo 5 secondi
      } else {
        this.payment();   // Torna allo step 4 (payment) dopo 5 secondi
      }
    }, 3500);
  }

  updateIcal() {
    const firstName = this.userInfoData.formData.firstName;
    const lastName = this.userInfoData.formData.lastName;
    const checkIn = this.checkInDate;
    const checkOut = this.checkOutDate;

    this.http.post('http://localhost:3000/api/update-ical', {
      checkIn,
      checkOut,
      guestName: firstName + '' + lastName
    }).subscribe({
      next: () => console.log('ICAL aggiornato'),
      error: (err: any) => console.error('Errore aggiornamento ICS', err)
    });
  }

  sendConfirmationEmail() {
    const formData = this.userInfoData?.formData;
    if (!formData) return;

    const name = formData.firstName + ' ' + formData.lastName;
    const email = formData.email;
    const img = this.userInfoData.fileUrl;
    const message = `
      Prenotazione ricevuta da ${name}
      Email: ${email}
      Numero di ospiti: ${this.numberOfGuests}
      Check-in: ${this.checkInDate}
      Check-out: ${this.checkOutDate}
      File: ${img}
      Totale: €${this.amountToPay}
    `;

    this.emailService.sendEmail(name, email, message).then(() => {
      console.log('Conferma inviata all’amministratore');
    }).catch((err) => {
      console.error('Errore nell’invio email:', err);
    });
  }
}
