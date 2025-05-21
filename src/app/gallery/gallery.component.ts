import { Component, OnInit, AfterViewInit, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-gallery',
  templateUrl: './gallery.component.html',
  styleUrls: ['./gallery.component.css'],
  standalone: true,
  imports: [CommonModule]
})
export class GalleryComponent implements AfterViewInit {
  @ViewChild('galleryContainer') galleryContainer!: ElementRef;
  
  images: any[] = [
    {
      itemImageSrc: '../../assets/images/casa1.jpg',
      alt: 'Description of image 1',
      title: 'Title of image 1'
    },
    {
      itemImageSrc: '../../assets/images/casa2.jpg',
      alt: 'Description of image 2',
      title: 'Title of image 2'
    },
    {
      itemImageSrc: '../../assets/images/casa3.jpg',
      alt: 'Description of image 3',
      title: 'Title of image 3'
    },
    {
      itemImageSrc: '../../assets/images/casa5.jpg',
      alt: 'Description of image 5',
      title: 'Title of image 5'
    },
    {
      itemImageSrc: '../../assets/images/casa6.jpg',
      alt: 'Description of image 6',
      title: 'Title of image 6'
    },
    {
      itemImageSrc: '../../assets/images/casa7.jpg',
      alt: 'Description of image 7',
      title: 'Title of image 7'
    },
    {
      itemImageSrc: '../../assets/images/casa8.jpg',
      alt: 'Description of image 8',
      title: 'Title of image 8'
    },
    {
      itemImageSrc: '../../assets/images/casa9.jpg',
      alt: 'Description of image 9',
      title: 'Title of image 9'
    },
    {
      itemImageSrc: '../../assets/images/casa10.jpg',
      alt: 'Description of image 10',
      title: 'Title of image 10'
    },
    {
      itemImageSrc: '../../assets/images/casa11.jpg',
      alt: 'Description of image 11',
      title: 'Title of image 11'
    },
    {
      itemImageSrc: '../../assets/images/casa12.jpg',
      alt: 'Description of image 12',
      title: 'Title of image 12'
    },
    {
      itemImageSrc: '../../assets/images/casa13.jpg',
      alt: 'Description of image 13',
      title: 'Title of image 13'
    },
    {
      itemImageSrc: '../../assets/images/casa14.jpg',
      alt: 'Description of image 14',
      title: 'Title of image 14'
    },
    {
      itemImageSrc: '../../assets/images/casa15.jpg',
      alt: 'Description of image 15',
      title: 'Title of image 15'
    },
    {
      itemImageSrc: '../../assets/images/casa16.jpg',
      alt: 'Description of image 16',
      title: 'Title of image 16'
    }
  ];

  currentIndex: number = 0;
  isLoading: boolean = true;
  private touchStartX: number = 0;
  private touchEndX: number = 0;
  private minSwipeDistance: number = 50;

  ngAfterViewInit() {
    this.setupTouchEvents();
  }

  setupTouchEvents() {
    const element = this.galleryContainer.nativeElement;
    
    element.addEventListener('touchstart', (e: TouchEvent) => {
      this.touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });
    
    element.addEventListener('touchend', (e: TouchEvent) => {
      this.touchEndX = e.changedTouches[0].screenX;
      this.handleSwipe();
    }, { passive: true });
  }

  handleSwipe() {
    const swipeDistance = this.touchEndX - this.touchStartX;
    
    if (swipeDistance > this.minSwipeDistance) {
      // Swipe a destra - immagine precedente
      this.prevImage();
    } else if (swipeDistance < -this.minSwipeDistance) {
      // Swipe a sinistra - immagine successiva
      this.nextImage();
    }
  }

  prevImage() {
    this.isLoading = true;
    this.currentIndex = this.currentIndex === 0 ? this.images.length - 1 : this.currentIndex - 1;
  }

  nextImage() {
    this.isLoading = true;
    this.currentIndex = (this.currentIndex + 1) % this.images.length;
  }
  
  goToImage(index: number) {
    if (index !== this.currentIndex) {
      this.isLoading = true;
      this.currentIndex = index;
    }
  }

  onImageLoad() {
    this.isLoading = false;
  }
}