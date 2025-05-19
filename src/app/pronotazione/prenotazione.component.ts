import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CalendarOptions } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import { FullCalendarModule } from '@fullcalendar/angular';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';

@Component({
  selector: 'app-prenotazione',
  standalone: true,
  imports: [
    CommonModule,
    FullCalendarModule,
    ReactiveFormsModule,
    HttpClientModule
  ],
  templateUrl: './prenotazione.component.html',
  styleUrls: ['./prenotazione.component.css']
})
export class PrenotazioneComponent implements OnInit {
  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin, interactionPlugin],
    initialView: 'dayGridMonth',
    selectable: false,
    dateClick: this.handleDateClick.bind(this),
    events: [],
  };

  selectedDates: string[] = [];
  bookedEvents: any[] = [];
  canProceed: boolean = false;
  showReservationForm: boolean = false;

  reservationForm: FormGroup;

  constructor(private fb: FormBuilder, private http: HttpClient) {
    this.reservationForm = this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      photo: [null]
    });
  }

  ngOnInit() {
    this.http.get<any[]>('http://localhost:3000/api/calendar?url=https://ical.booking.com/v1/export?t=REMOVED').subscribe(events => {
      this.bookedEvents = events.map(event => ({
        title: event.summary,
        start: event.start,
        end: event.end,
        backgroundColor: '#d1d5db', // grigio chiaro
        borderColor: '#9ca3af',
        textColor: '#111827'
      }));

      this.updateSelectionDisplay();
    });
  }

  handleDateClick(arg: any) {
    const clickedDate = arg.dateStr;

    if (this.selectedDates.includes(clickedDate)) {
      // Deseleziona se già presente
      this.selectedDates = this.selectedDates.filter(date => date !== clickedDate);
    } else {
      this.selectedDates.push(clickedDate);
    }

    this.selectedDates.sort(); // Ordina le date

    // Controlla se ci sono almeno due date (una notte)
    this.canProceed = this.selectedDates.length >= 2;

    this.updateSelectionDisplay();
  }

  updateSelectionDisplay() {
    const selectionEvents = this.selectedDates.map(date => ({
      title: 'Selezionato',
      start: date,
      allDay: true,
      backgroundColor: '#34d399', // verde chiaro
      borderColor: '#059669',
      textColor: '#fff'
    }));

    this.calendarOptions.events = [
      ...selectionEvents,
      ...this.bookedEvents
    ];
  }

  goToReservationForm() {
    this.showReservationForm = true;
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.reservationForm.get('photo')?.setValue(file);
    }
  }
}
