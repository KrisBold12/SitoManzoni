import { Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Meta, Title } from '@angular/platform-browser';
import { CalendarComponent } from '../calendar/calendar.component';
import { AdminPrices, AdminService } from '../services/admin.service';
import { formatDate } from '../services/dates';
import { I18nService } from '../services/i18n.service';

type View = 'loading' | 'login' | 'disabled' | 'ready';

const MIN_PRICE = 1;
const MAX_PRICE = 10000;

/** The owner's page for setting the price of each night. Italian only. */
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CalendarComponent, FormsModule],
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css'],
})
export class AdminComponent implements OnInit {
  private readonly admin = inject(AdminService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly i18n = inject(I18nService);
  private readonly title = inject(Title);

  view: View = 'loading';
  busy = false;
  error = '';
  message = '';

  password = '';
  data: AdminPrices | null = null;
  occupied: ReadonlySet<string> = new Set();
  selected: ReadonlySet<string> = new Set();
  dayPrice: number | null = null;
  basePrice: number | null = null;

  constructor() {
    inject(Meta).updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }

  ngOnInit(): void {
    // The calendar takes its month and weekday names from the site language.
    this.i18n.set('it', false);
    this.title.setTitle('Prezzi · The Window on the Dome');
    if (this.isBrowser) this.start();
  }

  private async start(): Promise<void> {
    try {
      if (await this.admin.session()) await this.load();
      else this.view = 'login';
    } catch (error) {
      this.fail(error);
    }
  }

  private async load(): Promise<void> {
    this.show(await this.admin.prices());
  }

  private show(data: AdminPrices): void {
    this.data = data;
    this.occupied = new Set(data.occupied);
    this.basePrice = data.basePrice;
    this.selected = new Set();
    this.dayPrice = null;
    this.view = 'ready';
  }

  private fail(error: unknown): void {
    const status = error instanceof HttpErrorResponse ? error.status : 0;
    const code = error instanceof HttpErrorResponse ? error.error?.code : '';
    if (status === 503 && code === 'ADMIN_DISABLED') {
      this.view = 'disabled';
    } else if (status === 401 && code === 'WRONG_PASSWORD') {
      this.error = 'Password sbagliata.';
    } else if (status === 401) {
      this.view = 'login';
      this.error = 'La sessione è scaduta. Entra di nuovo.';
    } else if (status === 400 && code === 'INVALID_DATES') {
      this.error = 'I prezzi si possono impostare solo per i prossimi 18 mesi.';
    } else if (status === 400) {
      this.error = `Controlla i valori: i prezzi sono in euro interi, da ${MIN_PRICE} a ${MAX_PRICE.toLocaleString('it-IT')} €.`;
    } else if (status === 0) {
      this.error = 'Connessione assente. Controlla la rete e riprova.';
    } else {
      this.error = 'Qualcosa non ha funzionato. Riprova tra poco.';
    }
    if (this.view === 'loading') this.view = 'login';
  }

  /** Runs one request with the busy flag and messages handled. */
  private async run(task: () => Promise<void>, done = ''): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.error = this.message = '';
    try {
      await task();
      this.message = done;
    } catch (error) {
      this.fail(error);
    } finally {
      this.busy = false;
    }
  }

  login(): Promise<void> {
    return this.run(async () => {
      await this.admin.login(this.password);
      this.password = '';
      await this.load();
    });
  }

  logout(): Promise<void> {
    return this.run(async () => {
      await this.admin.logout();
      this.data = null;
      this.view = 'login';
    });
  }

  validPrice(value: number | null): value is number {
    return Number.isInteger(value) && value! >= MIN_PRICE && value! <= MAX_PRICE;
  }

  onSelect(dates: string[]): void {
    this.selected = new Set(dates);
    this.message = '';
    // With one price shared by every selected day, start from it.
    const prices = new Set(dates.map(d => this.data!.prices[d] ?? this.data!.basePrice));
    this.dayPrice = prices.size === 1 ? [...prices][0] : null;
  }

  get selectionLabel(): string {
    const n = this.selected.size;
    if (n === 0) return 'Nessun giorno selezionato';
    if (n === 1) return formatDate([...this.selected][0], 'it-IT');
    return `${n} giorni selezionati`;
  }

  get hasOverrides(): boolean {
    return [...this.selected].some(d => this.data?.prices[d] !== undefined);
  }

  saveDays(): Promise<void> {
    const n = this.selected.size;
    const price = this.dayPrice;
    if (!n || !this.validPrice(price)) return Promise.resolve();
    return this.run(async () => this.show(await this.admin.setPrices([...this.selected], price)),
      `Prezzo di ${price} € salvato per ${n === 1 ? '1 giorno' : `${n} giorni`}.`);
  }

  resetDays(): Promise<void> {
    const n = this.selected.size;
    if (!n) return Promise.resolve();
    return this.run(async () => this.show(await this.admin.setPrices([...this.selected], null)),
      `${n === 1 ? '1 giorno torna' : `${n} giorni tornano`} al prezzo base.`);
  }

  clearSelection(): void {
    this.selected = new Set();
    this.dayPrice = null;
  }

  saveBase(): Promise<void> {
    const price = this.basePrice;
    if (!this.validPrice(price)) return Promise.resolve();
    return this.run(async () => this.show(await this.admin.setBasePrice(price)),
      `Prezzo base salvato: ${price} € a notte.`);
  }
}
