import { Component } from '@angular/core';
import { NavbarComponent } from '../navbar/navbar.component';
import { GalleryComponent } from '../gallery/gallery.component';
import { ContactFormComponent } from '../contact-form/contact-form.component';
import { PrenotazioneComponent } from '../prenotazione/prenotazione.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [NavbarComponent, GalleryComponent, ContactFormComponent, PrenotazioneComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
})
export class HomeComponent {
  readonly facts = [
    { value: '4', label: 'guests' },
    { value: '1', label: 'bedroom' },
    { value: '1', label: 'living room with sofa bed' },
    { value: '2', label: 'bathrooms' },
  ];

  readonly amenities = [
    'Wi-Fi',
    'Parking',
    'Air conditioning',
    'Heating',
    'TV',
    'Equipped kitchen',
    'Tableware and cutlery',
    'Coffee and tea',
  ];

  readonly year = new Date().getFullYear();
}
