import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CalendarOptions } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import { FullCalendarModule } from '@fullcalendar/angular';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-prenotazione',
  standalone: true,
  imports: [
    CommonModule,
    FullCalendarModule,
    HttpClientModule,
    FormsModule
  ],
  templateUrl: './prenotazione.component.html',
  styleUrls: ['./prenotazione.component.css']
})
export class PrenotazioneComponent implements OnInit {
  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin, interactionPlugin],
    initialView: 'dayGridMonth',
    selectable: false,
    events: [],
  };

  bookedEvents: any[] = [];
  disabledDates: string[] = [];

  today: string = this.formatDate(new Date());
  checkInDate: string | null = null;
  checkOutDate: string | null = null;
  minCheckInDate: string = this.getTomorrow();
  minCheckoutDate: string = '';

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.loadBookedEvents();
  }

  loadBookedEvents() {
    const url = 'http://localhost:3000/api/calendar?url=https://ical.booking.com/v1/export?t=REMOVED';

    this.http.get<any[]>(url).subscribe(events => {
      this.bookedEvents = events.map(event => ({
        title: event.summary,
        start: event.start,
        end: event.end,
      }));

      this.disabledDates = this.getDisabledDates(this.bookedEvents);
      this.updateCalendar();
    });
  }

  onCheckInChange() {
    if (!this.checkInDate) return;

    const checkIn = new Date(this.checkInDate);
    checkIn.setDate(checkIn.getDate() + 1);
    this.minCheckoutDate = this.formatDate(checkIn);

    if (this.checkOutDate && this.checkOutDate < this.minCheckoutDate) {
      this.checkOutDate = '';
    }

    this.updateCalendar();
  }

  onCheckOutChange() {
    this.updateCalendar();
  }

  updateCalendar() {
    const selectionEvents = [];

    if (this.checkInDate) {
      selectionEvents.push({
        title: 'Check-in',
        start: this.checkInDate,
        allDay: true,
        color: 'green'
      });
    }

    if (this.checkOutDate) {
      selectionEvents.push({
        title: 'Check-out',
        start: this.checkOutDate,
        allDay: true,
        color: 'red'
      });
    }

    this.calendarOptions.events = [...this.bookedEvents, ...selectionEvents];
  }

  getDisabledDates(events: any[]): string[] {
    const disabled: string[] = [];
    for (const event of events) {
      const start = new Date(event.start);
      const end = new Date(event.end);
      for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
        disabled.push(this.formatDate(new Date(d)));
      }
    }
    return disabled;
  }

  isDateDisabled(date: string): boolean {
    return this.disabledDates.includes(date);
  }

  formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  getTomorrow(): string {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return this.formatDate(tomorrow);
  }
}
