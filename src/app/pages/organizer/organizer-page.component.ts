import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-organizer-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './organizer-page.component.html',
  styleUrl: './organizer-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OrganizerPageComponent {
  submitted = false;

  submitPreview(): void {
    this.submitted = true;
  }
}
