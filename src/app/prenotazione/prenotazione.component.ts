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
  userInfoData: any = null;

  currentStep: 'calendar' | 'userinfo' | 'summary' | 'payment' = 'calendar';

  amountToPay = 100;

  // Enhanced payment result properties
  paymentDone = false;
  paymentSuccess = false;
  bookingUpdateInProgress = false;
  bookingUpdateComplete = false;
  bookingId: string | null = null;
  updateErrors: string[] = [];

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
    // Reset all states when going back to calendar
    this.resetBookingStates();
  }

  summary() {
    this.currentStep = 'summary';
  }

  payment() {
    this.currentStep = 'payment';
    this.resetPaymentStates();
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

    if (this.paymentSuccess) {
      console.log('✅ Payment successful - Starting post-payment process...');
      this.handleSuccessfulPayment();
    } else {
      console.log('❌ Payment failed');
      setTimeout(() => {
        this.payment(); // Return to payment after 3 seconds
      }, 3000);
    }
  }

  private async handleSuccessfulPayment() {
    try {
      // Start booking update process
      this.bookingUpdateInProgress = true;
      
      // Step 1: Update Booking.com calendar
      console.log('🔄 Step 1: Updating Booking calendar...');
      await this.updateBookingCalendar();
      
      // Step 2: Send confirmation emails
      console.log('🔄 Step 2: Sending confirmation emails...');
      await this.sendConfirmationEmail();
      
      // Mark process as complete
      this.bookingUpdateInProgress = false;
      this.bookingUpdateComplete = true;
      
      console.log('✅ All post-payment processes completed successfully');
      
      // Return to calendar after showing success message
      setTimeout(() => {
        this.resetAndReturnToCalendar();
      }, 5000);
      
    } catch (error) {
      console.error('❌ Error in post-payment process:', error);
      this.bookingUpdateInProgress = false;
      this.updateErrors.push('Some operations failed. Please contact support if needed.');
      
      // Still return to calendar after showing error
      setTimeout(() => {
        this.resetAndReturnToCalendar();
      }, 5000);
    }
  }

  private async updateBookingCalendar(): Promise<void> {
    if (!this.checkInDate || !this.checkOutDate || !this.userInfoData) {
      throw new Error('Missing booking information');
    }

    const formData = this.userInfoData.formData;
    const bookingData = {
      checkIn: this.checkInDate,
      checkOut: this.checkOutDate,
      guestName: `${formData.firstName} ${formData.lastName}`,
      guestEmail: formData.email,
      numberOfGuests: this.numberOfGuests
    };

    try {
      console.log('📅 Updating booking calendar with:', bookingData);
      
      const response = await this.http.post<any>(
        'http://localhost:3000/api/update-booking-calendar',
        bookingData
      ).toPromise();

      if (response && response.success) {
        this.bookingId = response.bookingId;
        console.log('✅ Booking calendar updated successfully:', response);
      } else {
        throw new Error(response?.message || 'Failed to update booking calendar');
      }

    } catch (error: any) {
      console.error('❌ Failed to update booking calendar:', error);
      
      // Add user-friendly error message
      if (error.status === 500) {
        this.updateErrors.push('Calendar update temporarily unavailable');
      } else if (error.status === 400) {
        this.updateErrors.push('Invalid booking information');
      } else {
        this.updateErrors.push('Calendar update failed - booking may need manual confirmation');
      }
      
      // Don't throw - we want to continue with email even if calendar update fails
      console.log('⚠️ Continuing with email notification despite calendar update failure');
    }
  }

  private async sendConfirmationEmail(): Promise<void> {
    const formData = this.userInfoData?.formData;
    if (!formData) {
      throw new Error('Missing user information for email');
    }

    try {
      const name = `${formData.firstName} ${formData.lastName}`;
      const email = formData.email;
      const img = this.userInfoData.fileUrl;
      
      const message = `
        🎉 New Booking Confirmation
        
        Guest Details:
        • Name: ${name}
        • Email: ${email}
        • Number of guests: ${this.numberOfGuests}
        
        Booking Details:
        • Check-in: ${this.checkInDate}
        • Check-out: ${this.checkOutDate}
        • Total Amount: €${this.amountToPay / 100}
        • Booking ID: ${this.bookingId || 'Pending'}
        
        Additional Information:
        • ID Document: ${img ? 'Uploaded' : 'Not provided'}
        • Booking Date: ${new Date().toLocaleString()}
        
        ${this.updateErrors.length > 0 ? 
          `\n⚠️ Note: ${this.updateErrors.join(', ')}` : 
          '✅ All systems updated successfully'
        }
      `;

      await this.emailService.sendEmail(name, email, message);
      console.log('✅ Confirmation email sent successfully');
      
    } catch (error) {
      console.error('❌ Failed to send confirmation email:', error);
      this.updateErrors.push('Email confirmation failed - please save your booking details');
    }
  }

  private resetPaymentStates() {
    this.paymentDone = false;
    this.paymentSuccess = false;
    this.bookingUpdateInProgress = false;
    this.bookingUpdateComplete = false;
    this.bookingId = null;
    this.updateErrors = [];
  }

  private resetBookingStates() {
    this.resetPaymentStates();
    // Keep user and date data when going back to calendar
    // this.userInfoData = null;
    // this.checkInDate = null;
    // this.checkOutDate = null;
  }

  private resetAndReturnToCalendar() {
    this.resetPaymentStates();
    this.userInfoData = null;
    this.checkInDate = null;
    this.checkOutDate = null;
    this.datesSelected = false;
    this.numberOfGuests = 1;
    this.currentStep = 'calendar';
  }

  // Helper method to get current booking status message
  getBookingStatusMessage(): string {
    if (this.bookingUpdateInProgress) {
      return 'Processing your booking...';
    } else if (this.bookingUpdateComplete) {
      if (this.updateErrors.length === 0) {
        return `Booking confirmed! Your booking ID is: ${this.bookingId}`;
      } else {
        return `Booking completed with some issues. Booking ID: ${this.bookingId || 'Pending'}`;
      }
    }
    return '';
  }

  // Helper method to check if there are any errors
  hasErrors(): boolean {
    return this.updateErrors.length > 0;
  }
}