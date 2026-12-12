import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

/** Sends messages to the host's inbox through EmailJS. Browser only. */
@Injectable({ providedIn: 'root' })
export class EmailService {
  async sendEmail(name: string, email: string, message: string): Promise<void> {
    // Loaded on first use so the library never runs during server rendering.
    const { default: emailjs } = await import('emailjs-com');
    const { serviceId, templateId, publicKey } = environment.emailjs;
    await emailjs.send(serviceId, templateId, { from_name: name, from_email: email, message }, publicKey);
  }
}
