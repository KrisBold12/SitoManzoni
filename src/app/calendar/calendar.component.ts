import { Component, OnInit, inject } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Calendar, CalendarOptions } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import { FullCalendarModule } from '@fullcalendar/angular';
import { CommonModule } from '@angular/common';
import interactionPlugin, { DateClickArg } from '@fullcalendar/interaction';
import { Output, EventEmitter } from '@angular/core';
import { cl } from '@fullcalendar/core/internal-common';


interface CalendarEvent {
  start: string;
  end: string;
  summary: string;
}

@Component({
  selector: 'app-calendario',
  standalone: true,
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.css'],
  imports: [CommonModule, HttpClientModule, FullCalendarModule],
})
export class CalendarComponent implements OnInit {
  private http = inject(HttpClient);

  checkInDate: string | null = null;
  checkOutDate: string | null = null;
  maxCheckoutDate: string | null = null;
  bookingEvents: any[] = []; // eventi dal backend

  occupiedDates: Set<string> = new Set();
  calendarVisible = true;

  @Output() dateSelectionValid = new EventEmitter<{ valid: boolean, checkInDate: string | null, checkOutDate: string | null }>();


  calendarOptions: CalendarOptions = {
  plugins: [dayGridPlugin, interactionPlugin],
  initialView: 'dayGridMonth',
  events: [],
  height: 'auto',
  dateClick: this.handleDateClick.bind(this),
  dayCellDidMount: (arg) => {
    const dateStr = arg.date.toLocaleDateString('sv-SE'); // ✅ NO timezone shift
    const todayStr = new Date().toLocaleDateString('sv-SE');
    const isPast = dateStr <= todayStr;
    const isOccupied = this.occupiedDates.has(dateStr);

    //const isAfterMaxCheckout = this.checkInDate && this.maxCheckoutDate && dateStr > this.maxCheckoutDate;

    if (isPast || isOccupied){ //|| isAfterMaxCheckout) {
      arg.el.style.backgroundColor = '#e0e0e0';
      arg.el.style.pointerEvents = 'none';
      arg.el.style.opacity = '0.6';
      arg.el.style.cursor = 'not-allowed';
    }
  },
  eventClick: this.handleEventClick.bind(this)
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

        this.occupiedDates = new Set();

        res.forEach(event => {
          const startDate = new Date(event.start);
          const endDate = new Date(event.end);

          // Intervallo [start, end)
          for (let d = new Date(startDate); d < endDate; d.setDate(d.getDate() + 1)) {
            const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            this.occupiedDates.add(dateStr);
          }
        });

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


  handleDateClick(arg: DateClickArg) {
    const clickedDate = arg.dateStr;
    const todayStr = new Date().toLocaleDateString('sv-SE');

    // Blocca selezione su date passate o occupate
    if (clickedDate <= todayStr || this.occupiedDates.has(clickedDate)) {
      return;
    }

    // Se clic su check-in o check-out già selezionati: reset
    if (clickedDate === this.checkInDate || clickedDate === this.checkOutDate) {
      this.checkInDate = null;
      this.checkOutDate = null;
      this.maxCheckoutDate = null;
      this.updateCalendarEvents();
      return;
    }

    // Se non c’è ancora il check-in: imposta check-in e calcola max checkout
    if (!this.checkInDate) {
      this.checkInDate = clickedDate;
      this.checkOutDate = null;

      const checkIn = new Date(clickedDate);
      let limit: Date | null = null;

      for (let i = 0; i < 365; i++) {
        const d = new Date(checkIn);
        d.setDate(d.getDate() + i + 1); // Giorno successivo

        const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        if (this.occupiedDates.has(dStr)) {
          limit = new Date(d);
          limit.setDate(limit.getDate() - 1); // Giorno prima dell'evento
          break;
        }
      }

      if (limit) {
        this.maxCheckoutDate = `${limit.getFullYear()}-${String(limit.getMonth() + 1).padStart(2, '0')}-${String(limit.getDate()).padStart(2, '0')}`;
      } else {
        this.maxCheckoutDate = null;
      }

      
      this.updateCalendarEvents();
      return;
    }

    // Se c’è già il check-in e si sta selezionando il check-out
    if (this.checkInDate && !this.checkOutDate) {
      // Blocca se va oltre il max checkout
      if (this.maxCheckoutDate && clickedDate > this.maxCheckoutDate) {
        return;
      }

      // Bloca se il check-out è prima del check-in
      if (clickedDate < this.checkInDate) {
        this.checkInDate = clickedDate;
        return;
      }

      const checkIn = new Date(this.checkInDate);
      const checkOut = new Date(clickedDate);

      // Controllo che non ci siano eventi in mezzo
      const intermediateDate = new Date(checkIn);
      intermediateDate.setDate(intermediateDate.getDate() + 1);
      while (intermediateDate < checkOut) {
        const intermediateStr = `${intermediateDate.getFullYear()}-${String(intermediateDate.getMonth() + 1).padStart(2, '0')}-${String(intermediateDate.getDate()).padStart(2, '0')}`;
        if (this.occupiedDates.has(intermediateStr)) {
          this.checkInDate = null;
          this.checkOutDate = null;
          this.maxCheckoutDate = null;
          this.updateCalendarEvents();
          return;
        }
        intermediateDate.setDate(intermediateDate.getDate() + 1);
      }

      this.checkOutDate = clickedDate;
      this.updateCalendarEvents();
      return;
    }

    // Altrimenti, reset e imposta nuovo check-in
    this.checkInDate = clickedDate;
    this.checkOutDate = null;
    this.maxCheckoutDate = null;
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

    // 🔔 Emissione evento
    this.dateSelectionValid.emit({
      valid: !!(this.checkInDate && this.checkOutDate),
      checkInDate: this.checkInDate,
      checkOutDate: this.checkOutDate
    });
  }
}