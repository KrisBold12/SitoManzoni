import { Component } from '@angular/core';
import { UserInfoComponent } from '../user-info/user-info.component';
import { trigger, transition, style, animate } from '@angular/animations';
import { CalendarComponent } from '../calendar/calendar.component';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-prenotazione',
  templateUrl: './prenotazione.component.html',
  styleUrls: ['./prenotazione.component.css'],
  standalone: true,
  imports: [
    UserInfoComponent,
    CalendarComponent,
    CommonModule
  ],
  animations: [
    trigger('fade', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('300ms ease-out', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('200ms ease-in', style({ opacity: 0 }))
      ])
    ])
  ]
})
export class PrenotazioneComponent {
  numberOfGuests = 1;
  datesSelected = false;

  showUserInfo = false;

  onDateSelection(valid: boolean) {
    this.datesSelected = valid;
  }

  procediPrenotazione() {
    this.showUserInfo = true;
  }

  mostraCalendario() {
    this.showUserInfo = false;
  }

  mostraUserInfo() {
    this.showUserInfo = true;
  }
}
