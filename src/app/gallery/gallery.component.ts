import { Component } from '@angular/core';

const PHOTOS = [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

@Component({
  selector: 'app-gallery',
  standalone: true,
  templateUrl: './gallery.component.html',
  styleUrls: ['./gallery.component.css'],
})
export class GalleryComponent {
  readonly images = PHOTOS.map((n, i) => ({
    src: `assets/images/casa${n}.jpg`,
    alt: `Photo ${i + 1} of ${PHOTOS.length} of the apartment`,
  }));

  currentIndex = 0;
  loading = true;
  private touchStartX: number | null = null;

  get current() {
    return this.images[this.currentIndex];
  }

  go(index: number): void {
    const next = (index + this.images.length) % this.images.length;
    if (next === this.currentIndex) return;
    this.loading = true;
    this.currentIndex = next;
  }

  prev(): void {
    this.go(this.currentIndex - 1);
  }

  next(): void {
    this.go(this.currentIndex + 1);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft') {
      this.prev();
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      this.next();
      event.preventDefault();
    }
  }

  onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.changedTouches[0].screenX;
  }

  onTouchEnd(event: TouchEvent): void {
    if (this.touchStartX === null) return;
    const distance = event.changedTouches[0].screenX - this.touchStartX;
    this.touchStartX = null;
    if (distance > 50) this.prev();
    else if (distance < -50) this.next();
  }
}
