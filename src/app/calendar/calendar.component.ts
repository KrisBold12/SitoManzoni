import { Component, OnInit, inject } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CalendarOptions } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import { FullCalendarModule } from '@fullcalendar/angular';
import { CommonModule } from '@angular/common';

interface CalendarEvent {
  start: string;
  end: string;
  summary: string;
}

@Component({
  selector: 'app-calendar',
  standalone: true,
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.css'],
  imports: [CommonModule, HttpClientModule, FullCalendarModule]
})
export class CalendarComponent implements OnInit {
  private http = inject(HttpClient);
  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin],
    initialView: 'dayGridMonth',
    events: [],
    height: 'auto'
  };

  ngOnInit() {
    const icalUrl = encodeURIComponent('https://ical.booking.com/v1/export?t=REMOVED');
    const backendUrl = `http://localhost:3000/api/calendar?url=${icalUrl}`;

    this.http.get<CalendarEvent[]>(backendUrl).subscribe({
      next: (res) => {
        this.calendarOptions.events = res.map(event => ({
          title: event.summary,
          start: event.start,
          end: event.end,
        }));
      },
      error: (err) => console.error('Errore nel caricamento:', err)
    });
  }
}
