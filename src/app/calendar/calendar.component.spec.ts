import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CalendarComponent, DateRange } from './calendar.component';

describe('CalendarComponent', () => {
  let fixture: ComponentFixture<CalendarComponent>;
  let calendar: CalendarComponent;
  let emitted: DateRange[];

  // Booked nights of 12 and 13 March: the guest leaves on the 14th.
  const occupied = new Set(['2027-03-12', '2027-03-13']);

  function day(iso: string) {
    for (const month of calendar.months) {
      const found = month.days.find(d => d.iso === iso);
      if (found) return found;
    }
    throw new Error(`${iso} is not on screen`);
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CalendarComponent] }).compileComponents();
    fixture = TestBed.createComponent(CalendarComponent);
    calendar = fixture.componentInstance;
    fixture.componentRef.setInput('occupied', occupied);
    fixture.componentRef.setInput('today', '2027-03-01');
    fixture.detectChanges();
    emitted = [];
    calendar.rangeChange.subscribe(r => emitted.push(r));
  });

  it('does not let you pick today, past days or booked nights as check-in', () => {
    expect(day('2027-03-01').selectable).toBeFalse();
    expect(day('2027-03-12').selectable).toBeFalse();
    expect(day('2027-03-02').selectable).toBeTrue();
  });

  it('picks check-in then check-out', () => {
    calendar.pick(day('2027-03-05'));
    calendar.pick(day('2027-03-08'));
    expect(emitted.at(-1)).toEqual({ checkIn: '2027-03-05', checkOut: '2027-03-08' });
  });

  it('allows check-out on the morning another guest arrives', () => {
    calendar.pick(day('2027-03-09'));
    expect(day('2027-03-12').selectable).toBeTrue();
    expect(day('2027-03-13').selectable).toBeFalse();
    calendar.pick(day('2027-03-12'));
    expect(emitted.at(-1)).toEqual({ checkIn: '2027-03-09', checkOut: '2027-03-12' });
  });

  it('allows check-in on the day the previous guest leaves', () => {
    expect(day('2027-03-14').selectable).toBeTrue();
  });

  it('starts over when the second click is before the check-in', () => {
    calendar.pick(day('2027-03-09'));
    calendar.pick(day('2027-03-04'));
    expect(emitted.at(-1)).toEqual({ checkIn: '2027-03-04', checkOut: null });
  });

  it('does not let a stay run across booked nights', () => {
    calendar.pick(day('2027-03-10'));
    expect(day('2027-03-15').selectable).toBeTrue(); // free night: becomes a new check-in
    calendar.pick(day('2027-03-15'));
    expect(emitted.at(-1)).toEqual({ checkIn: '2027-03-15', checkOut: null });
  });

  describe('prices', () => {
    it('shows a day override, otherwise the base price', () => {
      fixture.componentRef.setInput('basePrice', 340);
      fixture.componentRef.setInput('prices', { '2027-03-05': 500 });
      fixture.detectChanges();
      expect(calendar.priceOf('2027-03-05')).toBe(500);
      expect(calendar.priceOf('2027-03-06')).toBe(340);
    });

    it('shows no price without a base price', () => {
      expect(calendar.priceOf('2027-03-06')).toBeNull();
    });
  });

  describe('multi mode', () => {
    let selections: string[][];

    beforeEach(() => {
      fixture.componentRef.setInput('mode', 'multi');
      fixture.detectChanges();
      selections = [];
      calendar.selectedChange.subscribe(s => selections.push(s));
    });

    it('toggles days on and off', () => {
      calendar.pick(day('2027-03-05'));
      calendar.pick(day('2027-03-06'));
      expect(selections.at(-1)).toEqual(['2027-03-05', '2027-03-06']);
      calendar.pick(day('2027-03-05'));
      expect(selections.at(-1)).toEqual(['2027-03-06']);
      expect(emitted).toEqual([]);
    });

    it('lets booked days be priced but not past days', () => {
      expect(day('2027-03-12').selectable).toBeTrue();
      expect(day('2027-03-01').selectable).toBeFalse();
    });

    it('marks the selected days', () => {
      fixture.componentRef.setInput('selected', new Set(['2027-03-07']));
      fixture.detectChanges();
      expect(day('2027-03-07').start).toBeTrue();
    });
  });
});
