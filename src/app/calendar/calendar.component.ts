import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { addDays, formatDate, toIso } from '../services/dates';

export interface DateRange {
  checkIn: string | null;
  checkOut: string | null;
}

interface Day {
  iso: string;
  label: number;
  /** Can this day be clicked right now (as check-in or as check-out)? */
  selectable: boolean;
  /** Someone is already sleeping here that night. */
  taken: boolean;
  past: boolean;
  start: boolean;
  end: boolean;
  inRange: boolean;
  ariaLabel: string;
}

interface Month {
  title: string;
  /** Empty cells before day 1, so the grid starts on Monday. */
  offset: number[];
  days: Day[];
}

const monthTitle = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * A two-click range picker. First click picks the check-in night, second the
 * check-out day. Check-out may fall on a night someone else arrives, since
 * they only arrive once we leave.
 */
@Component({
  selector: 'app-calendario',
  standalone: true,
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.css'],
})
export class CalendarComponent implements OnChanges {
  @Input({ required: true }) occupied: ReadonlySet<string> = new Set();
  @Input({ required: true }) today!: string;
  @Input() maxNights = 60;
  @Input() checkIn: string | null = null;
  @Input() checkOut: string | null = null;
  @Output() rangeChange = new EventEmitter<DateRange>();

  /** First day of the left-hand month. */
  viewYear = 0;
  viewMonth = 0;
  hover: string | null = null;
  months: Month[] = [];

  readonly weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  ngOnChanges(): void {
    if (!this.viewYear) {
      const anchor = this.checkIn ?? this.today;
      this.viewYear = Number(anchor.slice(0, 4));
      this.viewMonth = Number(anchor.slice(5, 7)) - 1;
    }
    this.build();
  }

  get canGoBack(): boolean {
    return toIso(this.viewYear, this.viewMonth, 1) > this.today.slice(0, 8) + '01';
  }

  shift(months: number): void {
    const d = new Date(Date.UTC(this.viewYear, this.viewMonth + months, 1));
    this.viewYear = d.getUTCFullYear();
    this.viewMonth = d.getUTCMonth();
    this.build();
  }

  private isFreeNight(iso: string): boolean {
    return iso > this.today && !this.occupied.has(iso);
  }

  /** The latest check-out possible from the current check-in. */
  private get lastCheckOut(): string | null {
    if (!this.checkIn || this.checkOut) return null;
    let d = addDays(this.checkIn, 1);
    for (let n = 1; n < this.maxNights && !this.occupied.has(d); n++) d = addDays(d, 1);
    return d;
  }

  pick(day: Day): void {
    if (!day.selectable) return;
    const last = this.lastCheckOut;
    if (this.checkIn && !this.checkOut && last && day.iso > this.checkIn && day.iso <= last) {
      this.checkOut = day.iso;
    } else if (day.iso === this.checkIn && !this.checkOut) {
      this.checkIn = null;
    } else {
      this.checkIn = day.iso;
      this.checkOut = null;
    }
    this.hover = null;
    this.build();
    this.rangeChange.emit({ checkIn: this.checkIn, checkOut: this.checkOut });
  }

  clear(): void {
    this.checkIn = this.checkOut = this.hover = null;
    this.build();
    this.rangeChange.emit({ checkIn: null, checkOut: null });
  }

  preview(day: Day | null): void {
    const next = day && this.checkIn && !this.checkOut && day.selectable && day.iso > this.checkIn ? day.iso : null;
    if (next !== this.hover) {
      this.hover = next;
      this.build();
    }
  }

  private build(): void {
    const last = this.lastCheckOut;
    const rangeEnd = this.checkOut ?? this.hover;
    this.months = [0, 1].map(i => {
      const first = new Date(Date.UTC(this.viewYear, this.viewMonth + i, 1));
      const y = first.getUTCFullYear();
      const m = first.getUTCMonth();
      const length = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const days: Day[] = [];
      for (let d = 1; d <= length; d++) {
        const iso = toIso(y, m, d);
        const past = iso <= this.today;
        const taken = this.occupied.has(iso);
        const asCheckOut = !!last && iso > this.checkIn! && iso <= last;
        const selectable = this.isFreeNight(iso) || asCheckOut;
        const start = iso === this.checkIn;
        const end = iso === this.checkOut || (!this.checkOut && iso === this.hover);
        const inRange = !!this.checkIn && !!rangeEnd && iso > this.checkIn && iso < rangeEnd;
        let ariaLabel = formatDate(iso);
        if (start) ariaLabel += ', check-in';
        else if (iso === this.checkOut) ariaLabel += ', check-out';
        else if (taken && !asCheckOut) ariaLabel += ', booked';
        days.push({ iso, label: d, selectable, taken, past, start, end, inRange, ariaLabel });
      }
      return {
        title: monthTitle.format(first),
        offset: Array.from({ length: (first.getUTCDay() + 6) % 7 }),
        days,
      };
    });
  }
}
