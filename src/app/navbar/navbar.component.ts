import { Component, inject } from '@angular/core';
import { I18nService, Lang, MessageKey } from '../services/i18n.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css'],
})
export class NavbarComponent {
  readonly i = inject(I18nService);

  readonly links: { id: string; label: MessageKey }[] = [
    { id: 'apartment', label: 'nav.apartment' },
    { id: 'location', label: 'nav.location' },
    { id: 'photos', label: 'nav.photos' },
    { id: 'contact', label: 'nav.contact' },
  ];

  readonly languages: { code: Lang; label: string; name: string }[] = [
    { code: 'en', label: 'EN', name: 'English' },
    { code: 'it', label: 'IT', name: 'Italiano' },
  ];

  menuOpen = false;

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }
}
