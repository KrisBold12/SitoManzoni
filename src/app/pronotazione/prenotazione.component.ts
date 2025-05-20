import { Component, OnInit, inject } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CalendarOptions } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import { FullCalendarModule } from '@fullcalendar/angular';
import { CommonModule } from '@angular/common';
import interactionPlugin from '@fullcalendar/interaction';
import { cl } from '@fullcalendar/core/internal-common';


interface CalendarEvent {
  start: string;
  end: string;
  summary: string;
}

@Component({
  selector: 'app-prenotazione',
  standalone: true,
  templateUrl: './prenotazione.component.html',
  styleUrls: ['./prenotazione.component.css'],
  imports: [CommonModule, HttpClientModule, FullCalendarModule],
})
export class PrenotazioneComponent implements OnInit {
  private http = inject(HttpClient);

  checkInDate: string | null = null;
  checkOutDate: string | null = null;
  bookingEvents: any[] = []; // eventi dal backend

  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin, interactionPlugin],
    initialView: 'dayGridMonth',
    events: [],
    eventClick: this.handleEventClick.bind(this),
    dateClick: this.handleDateClick.bind(this),
    height: 'auto'
  };

  ngOnInit() {
    const icalUrl = encodeURIComponent('https://ical.booking.com/v1/export?t=REMOVED');
    const backendUrl = `http://localhost:3000/api/calendar?url=${icalUrl}`;

    this.http.get<CalendarEvent[]>(backendUrl).subscribe({
      next: (res) => {
        this.bookingEvents = res.map(event => ({
          title: event.summary,
          start: event.start,
          end: event.end,
        }));
        this.updateCalendarEvents();
      },
      error: (err) => console.error('Errore nel caricamento:', err)
    });
  }

  handleEventClick(arg: any): void {
    const clickedDateStr = arg.event.startStr;

    // Simula il click su una data già selezionata
    if (clickedDateStr === this.checkInDate || clickedDateStr === this.checkOutDate) {
      this.checkInDate = null;
      this.checkOutDate = null;
      this.updateCalendarEvents();
    }
  }


  handleDateClick(arg: any): void {
    const clickedDate = new Date(arg.dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    clickedDate.setHours(0, 0, 0, 0);

    if (clickedDate <= today) return; // Blocca oggi e passato

    // Se nulla è selezionato
    if (!this.checkInDate) {
      this.checkInDate = arg.dateStr;
      this.checkOutDate = null;
    }
    // Se solo check-in è selezionato
    else if (!this.checkOutDate) {
      const checkIn = new Date(this.checkInDate);
      if (clickedDate > checkIn) {
        this.checkOutDate = arg.dateStr;
      } else {
        // Click su data precedente → reset
        this.checkInDate = arg.dateStr;
        this.checkOutDate = null;
      }
    }
    // Se entrambe sono già selezionate → reset con nuova check-in
    else {
      this.checkInDate = arg.dateStr;
      this.checkOutDate = null;
    }

    this.updateCalendarEvents();
  }

  updateCalendarEvents(): void {
    const customEvents = [];

    if (this.checkInDate) {
      customEvents.push({
        title: 'Check-in',
        start: this.checkInDate,
        allDay: true,
        color: '#4caf50'
      });
    }

    if (this.checkOutDate) {
      customEvents.push({
        title: 'Check-out',
        start: this.checkOutDate,
        allDay: true,
        color: '#f44336'
      });
    }

    this.calendarOptions.events = [...this.bookingEvents, ...customEvents];
  }
}