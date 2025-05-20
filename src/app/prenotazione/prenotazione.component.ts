import { Component } from '@angular/core';
import { CalendarComponent } from '../calendar/calendar.component';
import { NgIf, NgFor, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-prenotazione',
  templateUrl: './prenotazione.component.html',
  styleUrls: ['./prenotazione.component.css'],
  standalone: true,
  imports: [CalendarComponent, NgIf, NgFor, FormsModule, CommonModule]
})
export class PrenotazioneComponent {
  numberOfGuests = 1;
  datesSelected = false;

  onDateSelection(valid: boolean) {
    this.datesSelected = valid;
  }

  procediPrenotazione() {
    console.log('Data e ospiti selezionati:', this.numberOfGuests);
    // Aggiungi qui la logica per proseguire la prenotazione
  }
}
