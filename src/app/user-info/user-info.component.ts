import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';

export interface GuestDetails {
  firstName: string;
  lastName: string;
  email: string;
  notes: string;
}

function emailsMatch(group: AbstractControl): ValidationErrors | null {
  const email = String(group.get('email')?.value ?? '').trim().toLowerCase();
  const confirm = String(group.get('confirmEmail')?.value ?? '').trim().toLowerCase();
  return !confirm || email === confirm ? null : { emailMismatch: true };
}

@Component({
  selector: 'app-user-info',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './user-info.component.html',
  styleUrls: ['./user-info.component.css'],
})
export class UserInfoComponent implements OnInit {
  @Input() initial: GuestDetails | null = null;
  @Output() submitted = new EventEmitter<GuestDetails>();
  @Output() back = new EventEmitter<void>();

  private readonly fb = inject(FormBuilder);
  readonly i = inject(I18nService);

  readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(60)]],
      lastName: ['', [Validators.required, Validators.maxLength(60)]],
      email: ['', [Validators.required, Validators.email]],
      confirmEmail: ['', [Validators.required]],
      notes: ['', [Validators.maxLength(1000)]],
    },
    { validators: emailsMatch },
  );

  ngOnInit(): void {
    if (this.initial) {
      this.form.patchValue({ ...this.initial, confirmEmail: this.initial.email });
    }
  }

  showError(name: string): boolean {
    const control = this.form.get(name);
    return !!control && control.invalid && control.touched;
  }

  get mismatch(): boolean {
    return !!this.form.errors?.['emailMismatch'] && !!this.form.get('confirmEmail')?.touched;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { firstName, lastName, email, notes } = this.form.getRawValue();
    this.submitted.emit({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), notes: notes.trim() });
  }
}
