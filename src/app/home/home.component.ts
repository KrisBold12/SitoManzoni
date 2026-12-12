import { Component, inject } from '@angular/core';
import { NavbarComponent } from '../navbar/navbar.component';
import { GalleryComponent } from '../gallery/gallery.component';
import { ContactFormComponent } from '../contact-form/contact-form.component';
import { PrenotazioneComponent } from '../prenotazione/prenotazione.component';
import { I18nService, MessageKey } from '../services/i18n.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [NavbarComponent, GalleryComponent, ContactFormComponent, PrenotazioneComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
})
export class HomeComponent {
  readonly i = inject(I18nService);

  readonly facts: { value: string; label: MessageKey }[] = [
    { value: '4', label: 'facts.guests' },
    { value: '1', label: 'facts.bedroom' },
    { value: '1', label: 'facts.living' },
    { value: '2', label: 'facts.bathrooms' },
  ];

  readonly amenities: MessageKey[] = [
    'amenity.wifi',
    'amenity.parking',
    'amenity.ac',
    'amenity.heating',
    'amenity.tv',
    'amenity.kitchen',
    'amenity.tableware',
    'amenity.coffee',
  ];

  readonly year = new Date().getFullYear();
}
