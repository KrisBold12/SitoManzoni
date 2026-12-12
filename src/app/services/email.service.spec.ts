import { TestBed } from '@angular/core/testing';
import { EmailService } from './email.service';

describe('EmailService', () => {
  it('can be created without touching EmailJS', () => {
    expect(TestBed.inject(EmailService)).toBeTruthy();
  });
});
