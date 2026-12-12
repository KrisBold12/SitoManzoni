import { Component, inject } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EmailService } from '../services/email.service';

@Component({
  selector: 'app-contact-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './contact-form.component.html',
  styleUrls: ['./contact-form.component.css'],
})
export class ContactFormComponent {
  private readonly fb = inject(FormBuilder);
  readonly i = inject(I18nService);
  private readonly emailService = inject(EmailService);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    message: ['', [Validators.required, Validators.maxLength(4000)]],
  });

  status: 'idle' | 'sending' | 'sent' | 'failed' = 'idle';

  showError(name: 'name' | 'email' | 'message'): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.status === 'sending') return;
    this.status = 'sending';
    const { name, email, message } = this.form.getRawValue();
    try {
      await this.emailService.sendEmail(name.trim(), email.trim(), message.trim());
      this.status = 'sent';
      this.form.reset();
    } catch (error) {
      console.error('Contact email failed:', error);
      this.status = 'failed';
    }
  }
}
