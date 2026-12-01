import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { EventCategory, EVENT_CATEGORY_LABELS, PopUpEvent } from '../../models/event.model';
import { AuthService } from '../../services/auth.service';
import { EventsService } from '../../services/events.service';
import { ParticipationService } from '../../services/participation.service';
import { EventMapComponent } from '../../shared/components/event-map/event-map.component';
import { EventModalComponent } from '../../shared/components/event-modal/event-modal.component';

type CategoryFilter = EventCategory | 'all';

interface MapFilter {
  value: CategoryFilter;
  label: string;
}

interface CityOption {
  name: string;
  count: number;
}

@Component({
  selector: 'app-map-page',
  standalone: true,
  imports: [EventMapComponent, EventModalComponent, FormsModule, RouterLink],
  templateUrl: './map-page.component.html',
  styleUrl: './map-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MapPageComponent {
  @ViewChild('searchWrapper')
  private readonly searchWrapper?: ElementRef<HTMLElement>;

  readonly eventStore = inject(EventsService);
  readonly auth = inject(AuthService);
  readonly participation = inject(ParticipationService);
  readonly events = this.eventStore.events;
  readonly filters: MapFilter[] = [
    { value: 'all', label: 'Toutes les pépites' },
    { value: 'matcha', label: EVENT_CATEGORY_LABELS.matcha },
    { value: 'mode', label: EVENT_CATEGORY_LABELS.mode },
    { value: 'beaute', label: EVENT_CATEGORY_LABELS.beaute },
    { value: 'seconde-main', label: EVENT_CATEGORY_LABELS['seconde-main'] },
    { value: 'autre', label: EVENT_CATEGORY_LABELS.autre }
  ];

  readonly activeFilter = signal<CategoryFilter>('all');
  readonly selectedCity = signal<string | null>(null);
  readonly searchTerm = signal('');
  readonly cityDropdownOpen = signal(false);

  readonly availableCities = computed<CityOption[]>(() => {
    const counts = new Map<string, number>();
    for (const event of this.events()) {
      counts.set(event.city, (counts.get(event.city) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  });

  readonly filteredEvents = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const city = this.selectedCity();

    return this.events().filter((event) => {
      const matchesCategory =
        this.activeFilter() === 'all' || event.category === this.activeFilter();
      const matchesCity = !city || event.city === city;
      const matchesSearch =
        !search ||
        event.city.toLowerCase().includes(search) ||
        event.title.toLowerCase().includes(search) ||
        event.location.toLowerCase().includes(search);

      return matchesCategory && matchesCity && matchesSearch;
    });
  });

  selectedEvent: PopUpEvent | null = this.events()[0] ?? null;
  focusedEvent: PopUpEvent | null = null;
  modalEvent: PopUpEvent | null = null;

  constructor() {
    void this.eventStore.loadEvents();
    void this.participation.loadState();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (this.cityDropdownOpen() && target && this.searchWrapper && !this.searchWrapper.nativeElement.contains(target)) {
      this.cityDropdownOpen.set(false);
    }
  }

  openCityDropdown(): void {
    this.cityDropdownOpen.set(true);
  }

  selectCity(city: string | null): void {
    this.selectedCity.set(city);
    this.cityDropdownOpen.set(false);
    this.keepSelectedEventVisible();
  }

  selectFilter(filter: CategoryFilter): void {
    this.activeFilter.set(filter);
    this.keepSelectedEventVisible();
  }

  search(value: string): void {
    this.searchTerm.set(value);
    this.keepSelectedEventVisible();
  }

  clearSearchAndCity(): void {
    this.selectedCity.set(null);
    this.searchTerm.set('');
    this.cityDropdownOpen.set(false);
    this.keepSelectedEventVisible();
  }

  selectEvent(event: PopUpEvent): void {
    this.selectedEvent = event;
    this.focusedEvent = event;
  }

  clearSelectedEvent(): void {
    this.selectedEvent = null;
    this.focusedEvent = null;
  }

  openEventDetails(): void {
    this.modalEvent = this.selectedEvent;
  }

  closeEventDetails(): void {
    this.modalEvent = null;
  }

  formatEntryPrice(cents: number | null | undefined): string {
    if (cents == null) return 'Prix non renseigné';
    if (cents <= 0) {
      return 'Entrée gratuite';
    }
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: cents % 100 === 0 ? 0 : 2
    }).format(cents / 100);
  }

  private keepSelectedEventVisible(): void {
    if (!this.selectedEvent || !this.filteredEvents().some((event) => event.id === this.selectedEvent?.id)) {
      this.selectedEvent = this.filteredEvents()[0] ?? null;
      this.focusedEvent = null;
    }
  }
}
