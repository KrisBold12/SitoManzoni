import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';

export type Lang = 'en' | 'it';

const STORAGE_KEY = 'lang';

/**
 * Every piece of copy on the site, in both languages. `{name}` placeholders
 * are filled by `t(key, { name })`.
 */
const en = {
  'meta.title': 'The Window on the Dome | Apartment in Como',

  'nav.apartment': 'The apartment',
  'nav.location': 'Location',
  'nav.photos': 'Photos',
  'nav.contact': 'Contact',
  'nav.book': 'Book your stay',
  'nav.menu': 'Menu',
  'nav.sections': 'Sections',
  'nav.language': 'Language',

  'hero.lede': 'A one-bedroom apartment on Via Manzoni, in the centre of Como. From the balcony you look straight onto the cathedral dome.',
  'hero.cta': 'Check availability',
  'hero.photos': 'See the photos',
  'hero.alt': 'The view from the balcony: Via Manzoni and the green copper dome of Como cathedral',
  'hero.caption': 'The view from the balcony',

  'facts.guests': 'guests',
  'facts.bedroom': 'bedroom',
  'facts.living': 'living room with sofa bed',
  'facts.bathrooms': 'bathrooms',

  'apartment.title': 'The apartment',
  'apartment.p1': 'The apartment sleeps up to four: a double bedroom, a living room with a comfortable sofa bed, and two bathrooms, so nobody waits in the morning.',
  'apartment.p2': 'Restaurants, bars and shops are all within walking distance, and the lake is a short stroll away: city life and lakeside walks from the same front door.',
  'apartment.amenities': 'In the apartment',
  'amenity.wifi': 'Wi-Fi',
  'amenity.parking': 'Parking',
  'amenity.ac': 'Air conditioning',
  'amenity.heating': 'Heating',
  'amenity.tv': 'TV',
  'amenity.kitchen': 'Equipped kitchen',
  'amenity.tableware': 'Tableware and cutlery',
  'amenity.coffee': 'Coffee and tea',

  'location.title': 'Location',
  'location.text': 'Via Alessandro Manzoni 2, 22100 Como. The cathedral is across the street, the lakefront a short walk away, and the train station about five minutes on foot.',
  'location.maps': 'Open in Google Maps',
  'location.mapTitle': 'Map of Via Alessandro Manzoni 2, Como',

  'photos.title': 'Photos',
  'gallery.alt': 'Photo {n} of {total} of the apartment',
  'gallery.region': 'Apartment photos. Use the arrow keys to browse.',
  'gallery.prev': 'Previous photo',
  'gallery.next': 'Next photo',
  'gallery.choose': 'Choose a photo',

  'book.title': 'Book your stay',
  'book.intro': "Pick your dates, tell us who's coming, and pay securely by card. You'll get a confirmation straight away.",
  'book.step.dates': 'Dates',
  'book.step.details': 'Your details',
  'book.step.payment': 'Payment',
  'book.soon': 'Online booking opens soon. Until then, write to us below to book.',
  'book.incomplete': 'Some bookings could not be loaded, so you can browse the calendar but not pay right now. Try again later, or write to us below.',
  'book.retry': 'Try again',
  'book.loading': 'Loading availability…',
  'book.whoTitle': "Who's coming?",
  'book.paymentTitle': 'Payment',
  'book.loadingPayment': 'Loading the secure payment form…',
  'book.backToDetails': 'Back to your details',
  'book.confirming': 'Confirming your booking…',
  'book.confirmingText': "Your payment went through. We're recording your stay now.",
  'book.received': 'Payment received',
  'book.doneTitle': "You're booked, {name}.",
  'book.doneText': "We'll see you on {date}. We've received your booking and will email {email} with arrival details.",
  'book.reference': 'Booking reference:',
  'book.again': 'Make another booking',
  'book.confirmFailed': 'Your payment went through, but we could not record the booking automatically. We have your payment and will confirm by email.',

  'summary.title': 'Your stay',
  'summary.checkIn': 'Check-in',
  'summary.checkOut': 'Check-out',
  'summary.guests': 'Guests',
  'summary.choose': 'Choose a date',
  'summary.fewer': 'One guest fewer',
  'summary.more': 'One guest more',
  'summary.night': 'night',
  'summary.nights': 'nights',
  'summary.from': 'From',
  'summary.perNight': '/ night',
  'summary.continue': 'Continue',
  'summary.hint': 'Select your check-in and check-out days on the calendar.',

  'cal.prev': 'Previous month',
  'cal.next': 'Next month',
  'cal.available': 'Available',
  'cal.booked': 'Booked',
  'cal.yourStay': 'Your stay',
  'cal.clear': 'Clear dates',
  'cal.ariaCheckIn': 'check-in',
  'cal.ariaCheckOut': 'check-out',
  'cal.ariaBooked': 'booked',

  'guest.first': 'First name',
  'guest.firstError': 'Enter your first name.',
  'guest.last': 'Last name',
  'guest.lastError': 'Enter your last name.',
  'guest.email': 'Email',
  'guest.emailError': 'Enter a valid email address, like name@example.com.',
  'guest.repeat': 'Repeat email',
  'guest.mismatch': "The two email addresses don't match.",
  'guest.repeatError': 'Repeat your email address.',
  'guest.notes': 'Arrival time or requests',
  'guest.optional': '(optional)',
  'guest.idNote': "On arrival we'll ask for an ID document for each guest, as Italian law requires.",
  'guest.back': 'Back to dates',
  'guest.continue': 'Continue to payment',

  'pay.testMode': 'Test mode: no real payment is taken. Use card 4242 4242 4242 4242, any future date and any CVC.',
  'pay.loading': 'Loading the secure payment form…',
  'pay.pay': 'Pay',
  'pay.payAmount': 'Pay {amount}',
  'pay.paying': 'Paying…',
  'pay.stripe': 'Payments are processed by Stripe. Your card details never reach our server.',
  'pay.loadFailed': 'The payment form could not be loaded. Refresh the page and try again.',
  'pay.failed': 'The payment did not go through. Check your card details and try again.',
  'pay.processing': 'The payment is still processing. Do not pay again: we will email you once it completes.',

  'contact.title': 'Contact',
  'contact.intro': "Questions about the apartment, arrival times or a longer stay? Write to us and we'll reply by email.",
  'contact.name': 'Name',
  'contact.nameError': 'Enter your name.',
  'contact.email': 'Email',
  'contact.emailError': 'Enter a valid email address, so we can reply.',
  'contact.message': 'Message',
  'contact.messageError': 'Write a message before sending.',
  'contact.failed': "The message wasn't sent. Check your connection and try again.",
  'contact.send': 'Send message',
  'contact.sending': 'Sending…',
  'contact.sent': "Message sent. We'll reply to your email, usually within a day.",
  'contact.another': 'Write another message',

  // Errors from the API, by code
  'err.network': 'Could not reach the booking service. Check your connection and try again.',
  'err.unavailable': 'Online booking is not available right now. Write to us below to book.',
  'err.INVALID_DATES': 'Those dates are not valid. Choose them again on the calendar.',
  'err.CHECKIN_TOO_SOON': 'Check-in must be from tomorrow onwards.',
  'err.INVALID_RANGE': 'Check-out must be after check-in.',
  'err.STAY_TOO_LONG': 'This stay is longer than we can book online. Write to us for long stays.',
  'err.INVALID_GUESTS': 'The number of guests is not valid for this apartment.',
  'err.AVAILABILITY_UNKNOWN': 'We cannot confirm availability right now. Try again later, or write to us to book.',
  'err.DATES_TAKEN': 'Some of these nights are already booked. Choose other dates.',
  'err.PAYMENT_START_FAILED': 'The payment could not be started. Try again, or write to us to book.',
  'err.PAYMENTS_NOT_CONFIGURED': 'Online payment is not available right now. Write to us to book.',
  'err.PAYMENT_NOT_COMPLETED': 'The payment has not gone through yet.',
  'err.DATES_TAKEN_AFTER_PAYMENT': 'These nights were booked by someone else while you were paying. We will contact you to refund or rebook.',
  'err.SERVER_ERROR': 'Something went wrong on our side. Try again in a moment.',
  'err.loadAvailability': 'Availability could not be loaded.',
} as const;

export type MessageKey = keyof typeof en;

const it: Record<MessageKey, string> = {
  'meta.title': 'The Window on the Dome | Appartamento a Como',

  'nav.apartment': "L'appartamento",
  'nav.location': 'Posizione',
  'nav.photos': 'Foto',
  'nav.contact': 'Contatti',
  'nav.book': 'Prenota',
  'nav.menu': 'Menu',
  'nav.sections': 'Sezioni',
  'nav.language': 'Lingua',

  'hero.lede': 'Un bilocale in via Manzoni, nel centro di Como. Dal balcone si vede la cupola del Duomo.',
  'hero.cta': 'Verifica disponibilità',
  'hero.photos': 'Guarda le foto',
  'hero.alt': 'La vista dal balcone: via Manzoni e la cupola verde in rame del Duomo di Como',
  'hero.caption': 'La vista dal balcone',

  'facts.guests': 'ospiti',
  'facts.bedroom': 'camera da letto',
  'facts.living': 'soggiorno con divano letto',
  'facts.bathrooms': 'bagni',

  'apartment.title': "L'appartamento",
  'apartment.p1': "L'appartamento ospita fino a quattro persone: una camera matrimoniale, un soggiorno con un comodo divano letto e due bagni, così la mattina nessuno deve aspettare.",
  'apartment.p2': 'Ristoranti, bar e negozi sono tutti raggiungibili a piedi, e il lago è a pochi passi: la vita di città e le passeggiate sul lungolago dalla stessa porta di casa.',
  'apartment.amenities': "Nell'appartamento",
  'amenity.wifi': 'Wi-Fi',
  'amenity.parking': 'Parcheggio',
  'amenity.ac': 'Aria condizionata',
  'amenity.heating': 'Riscaldamento',
  'amenity.tv': 'TV',
  'amenity.kitchen': 'Cucina attrezzata',
  'amenity.tableware': 'Stoviglie e posate',
  'amenity.coffee': 'Caffè e tè',

  'location.title': 'Posizione',
  'location.text': 'Via Alessandro Manzoni 2, 22100 Como. Il Duomo è dall\'altra parte della strada, il lungolago a pochi passi e la stazione a circa cinque minuti a piedi.',
  'location.maps': 'Apri in Google Maps',
  'location.mapTitle': 'Mappa di via Alessandro Manzoni 2, Como',

  'photos.title': 'Foto',
  'gallery.alt': "Foto {n} di {total} dell'appartamento",
  'gallery.region': "Foto dell'appartamento. Usa le frecce della tastiera per scorrerle.",
  'gallery.prev': 'Foto precedente',
  'gallery.next': 'Foto successiva',
  'gallery.choose': 'Scegli una foto',

  'book.title': 'Prenota il tuo soggiorno',
  'book.intro': 'Scegli le date, dicci chi viene e paga con carta in modo sicuro. Ricevi subito la conferma.',
  'book.step.dates': 'Date',
  'book.step.details': 'I tuoi dati',
  'book.step.payment': 'Pagamento',
  'book.soon': 'Le prenotazioni online apriranno a breve. Nel frattempo scrivici qui sotto per prenotare.',
  'book.incomplete': 'Non siamo riusciti a caricare tutte le prenotazioni: puoi consultare il calendario ma non pagare. Riprova più tardi, oppure scrivici qui sotto.',
  'book.retry': 'Riprova',
  'book.loading': 'Caricamento disponibilità…',
  'book.whoTitle': 'Chi viene?',
  'book.paymentTitle': 'Pagamento',
  'book.loadingPayment': 'Caricamento del modulo di pagamento sicuro…',
  'book.backToDetails': 'Torna ai tuoi dati',
  'book.confirming': 'Stiamo confermando la prenotazione…',
  'book.confirmingText': 'Il pagamento è andato a buon fine. Stiamo registrando il tuo soggiorno.',
  'book.received': 'Pagamento ricevuto',
  'book.doneTitle': 'Prenotazione confermata, {name}.',
  'book.doneText': "Ti aspettiamo il {date}. Abbiamo ricevuto la prenotazione e scriveremo a {email} con le informazioni per l'arrivo.",
  'book.reference': 'Codice prenotazione:',
  'book.again': "Fai un'altra prenotazione",
  'book.confirmFailed': 'Il pagamento è andato a buon fine, ma non siamo riusciti a registrare la prenotazione automaticamente. Abbiamo ricevuto il pagamento e ti confermeremo via email.',

  'summary.title': 'Il tuo soggiorno',
  'summary.checkIn': 'Arrivo',
  'summary.checkOut': 'Partenza',
  'summary.guests': 'Ospiti',
  'summary.choose': 'Scegli una data',
  'summary.fewer': 'Un ospite in meno',
  'summary.more': 'Un ospite in più',
  'summary.night': 'notte',
  'summary.nights': 'notti',
  'summary.from': 'Da',
  'summary.perNight': '/ notte',
  'summary.continue': 'Continua',
  'summary.hint': 'Seleziona sul calendario il giorno di arrivo e quello di partenza.',

  'cal.prev': 'Mese precedente',
  'cal.next': 'Mese successivo',
  'cal.available': 'Disponibile',
  'cal.booked': 'Occupato',
  'cal.yourStay': 'Il tuo soggiorno',
  'cal.clear': 'Cancella date',
  'cal.ariaCheckIn': 'arrivo',
  'cal.ariaCheckOut': 'partenza',
  'cal.ariaBooked': 'occupato',

  'guest.first': 'Nome',
  'guest.firstError': 'Inserisci il tuo nome.',
  'guest.last': 'Cognome',
  'guest.lastError': 'Inserisci il tuo cognome.',
  'guest.email': 'Email',
  'guest.emailError': 'Inserisci un indirizzo email valido, ad esempio nome@esempio.it.',
  'guest.repeat': 'Ripeti email',
  'guest.mismatch': 'I due indirizzi email non coincidono.',
  'guest.repeatError': 'Ripeti il tuo indirizzo email.',
  'guest.notes': 'Orario di arrivo o richieste',
  'guest.optional': '(facoltativo)',
  'guest.idNote': 'All\'arrivo ti chiederemo un documento d\'identità per ogni ospite, come previsto dalla legge italiana.',
  'guest.back': 'Torna alle date',
  'guest.continue': 'Continua al pagamento',

  'pay.testMode': 'Modalità di prova: nessun addebito reale. Usa la carta 4242 4242 4242 4242, una data futura e un CVC qualsiasi.',
  'pay.loading': 'Caricamento del modulo di pagamento sicuro…',
  'pay.pay': 'Paga',
  'pay.payAmount': 'Paga {amount}',
  'pay.paying': 'Pagamento in corso…',
  'pay.stripe': 'I pagamenti sono gestiti da Stripe. I dati della tua carta non passano dal nostro server.',
  'pay.loadFailed': 'Non è stato possibile caricare il modulo di pagamento. Ricarica la pagina e riprova.',
  'pay.failed': 'Il pagamento non è andato a buon fine. Controlla i dati della carta e riprova.',
  'pay.processing': 'Il pagamento è ancora in elaborazione. Non pagare di nuovo: ti scriveremo appena sarà completato.',

  'contact.title': 'Contatti',
  'contact.intro': "Domande sull'appartamento, sull'orario di arrivo o su un soggiorno più lungo? Scrivici e ti risponderemo via email.",
  'contact.name': 'Nome',
  'contact.nameError': 'Inserisci il tuo nome.',
  'contact.email': 'Email',
  'contact.emailError': 'Inserisci un indirizzo email valido, così possiamo risponderti.',
  'contact.message': 'Messaggio',
  'contact.messageError': 'Scrivi un messaggio prima di inviarlo.',
  'contact.failed': 'Il messaggio non è stato inviato. Controlla la connessione e riprova.',
  'contact.send': 'Invia messaggio',
  'contact.sending': 'Invio in corso…',
  'contact.sent': 'Messaggio inviato. Ti risponderemo via email, di solito entro un giorno.',
  'contact.another': 'Scrivi un altro messaggio',

  'err.network': 'Impossibile raggiungere il servizio di prenotazione. Controlla la connessione e riprova.',
  'err.unavailable': 'Le prenotazioni online non sono disponibili in questo momento. Scrivici qui sotto per prenotare.',
  'err.INVALID_DATES': 'Le date non sono valide. Sceglile di nuovo sul calendario.',
  'err.CHECKIN_TOO_SOON': "L'arrivo deve essere da domani in poi.",
  'err.INVALID_RANGE': "La partenza deve essere dopo l'arrivo.",
  'err.STAY_TOO_LONG': 'Questo soggiorno è troppo lungo per la prenotazione online. Scrivici per i soggiorni lunghi.',
  'err.INVALID_GUESTS': 'Il numero di ospiti non è valido per questo appartamento.',
  'err.AVAILABILITY_UNKNOWN': 'Non possiamo confermare la disponibilità in questo momento. Riprova più tardi, oppure scrivici per prenotare.',
  'err.DATES_TAKEN': 'Alcune di queste notti sono già occupate. Scegli altre date.',
  'err.PAYMENT_START_FAILED': 'Non è stato possibile avviare il pagamento. Riprova, oppure scrivici per prenotare.',
  'err.PAYMENTS_NOT_CONFIGURED': 'Il pagamento online non è disponibile in questo momento. Scrivici per prenotare.',
  'err.PAYMENT_NOT_COMPLETED': 'Il pagamento non è ancora andato a buon fine.',
  'err.DATES_TAKEN_AFTER_PAYMENT': 'Queste notti sono state prenotate da qualcun altro mentre pagavi. Ti contatteremo per il rimborso o per nuove date.',
  'err.SERVER_ERROR': 'Si è verificato un errore da parte nostra. Riprova tra un momento.',
  'err.loadAvailability': 'Non è stato possibile caricare la disponibilità.',
};

const dictionaries: Record<Lang, Record<MessageKey, string>> = { en, it };

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** The prerendered page is English; the browser switches on start-up if needed. */
  readonly lang = signal<Lang>('en');

  constructor() {
    if (this.isBrowser) this.set(this.initialLang(), false);
  }

  /** BCP 47 locale for Intl formatting. */
  get locale(): string {
    return this.lang() === 'it' ? 'it-IT' : 'en-GB';
  }

  set(lang: Lang, remember = true): void {
    this.lang.set(lang);
    this.document.documentElement.lang = lang;
    this.title.setTitle(this.t('meta.title'));
    if (remember && this.isBrowser) {
      try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* private mode */ }
    }
  }

  t(key: MessageKey, params?: Record<string, string | number>): string {
    let text = dictionaries[this.lang()][key];
    if (params) {
      for (const [name, value] of Object.entries(params)) text = text.replace(`{${name}}`, String(value));
    }
    return text;
  }

  private initialLang(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'it') return saved;
    } catch { /* storage blocked */ }
    return navigator.language?.toLowerCase().startsWith('it') ? 'it' : 'en';
  }
}
