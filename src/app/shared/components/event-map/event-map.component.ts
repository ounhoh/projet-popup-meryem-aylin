import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild
} from '@angular/core';
import * as L from 'leaflet';

import { PopUpEvent } from '../../../models/event.model';

const FRANCE_CENTER: L.LatLngExpression = [46.6, 2.4];

@Component({
  selector: 'app-event-map',
  standalone: true,
  templateUrl: './event-map.component.html',
  styleUrl: './event-map.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EventMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapContainer', { static: true })
  private readonly mapContainer!: ElementRef<HTMLDivElement>;

  @Input({ required: true }) events: PopUpEvent[] = [];
  @Input() fullPage = false;
  @Input() focusedEvent: PopUpEvent | null = null;
  @Output() readonly eventSelected = new EventEmitter<PopUpEvent>();

  private map: L.Map | null = null;
  private markers: L.CircleMarker[] = [];
  private viewReady = false;

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.map = L.map(this.mapContainer.nativeElement, {
      zoomControl: false,
      minZoom: 4,
      maxZoom: 18
    }).setView(FRANCE_CENTER, 5.5);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
    }).addTo(this.map);

    L.control.zoom({ position: 'bottomright' }).addTo(this.map);
    this.renderMarkers();

    window.setTimeout(() => this.map?.invalidateSize(), 0);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.viewReady) {
      return;
    }

    if (changes['events']) {
      this.renderMarkers();
    }
    if (changes['focusedEvent'] && this.focusedEvent && this.map) {
      const { lat, lng } = this.focusedEvent.coordinates;
      this.map.setView([lat, lng], Math.max(this.map.getZoom(), 12));
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
    this.markers = [];
  }

  private renderMarkers(): void {
    if (!this.map) {
      return;
    }

    this.clearMarkers();

    if (this.events.length === 0) {
      this.map.setView(FRANCE_CENTER, 5.5);
      return;
    }

    const bounds = L.latLngBounds(
      this.events.map(
        (event) => [event.coordinates.lat, event.coordinates.lng] as [number, number]
      )
    );

    const groups = new Map<string, PopUpEvent[]>();
    for (const event of this.events) {
      const { lat, lng } = event.coordinates;
      const key = `${lat},${lng}`;
      const group = groups.get(key);
      if (group) {
        group.push(event);
      } else {
        groups.set(key, [event]);
      }
    }

    for (const group of groups.values()) {
      const event = group[0];
      const marker = L.circleMarker(
        [event.coordinates.lat, event.coordinates.lng],
        {
          radius: 10,
          color: '#fffdf9',
          weight: 3,
          fillColor: '#c8694e',
          fillOpacity: 1
        }
      );

      const tooltip = document.createElement('span');
      tooltip.textContent = group.length === 1
        ? event.title
        : `${group.length} événements à cet emplacement`;
      marker.bindTooltip(tooltip, {
        direction: 'top',
        offset: L.point(0, -8),
        opacity: 0.96
      });
      if (group.length === 1) {
        marker.on('click', () => this.eventSelected.emit(event));
      } else {
        const content = document.createElement('div');
        content.className = 'map-event-group';
        const heading = document.createElement('strong');
        heading.textContent = `${group.length} événements à cet emplacement`;
        content.appendChild(heading);

        for (const groupedEvent of group) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = `${groupedEvent.title} — ${groupedEvent.date} · ${groupedEvent.time}`;
          button.addEventListener('click', () => {
            marker.closePopup();
            this.eventSelected.emit(groupedEvent);
          });
          content.appendChild(button);
        }
        marker.bindPopup(content, { maxHeight: 240 });
      }
      marker.addTo(this.map);
      this.markers.push(marker);
    }

    if (this.events.length === 1) {
      this.map.setView(
        [this.events[0].coordinates.lat, this.events[0].coordinates.lng],
        12
      );
    } else {
      this.map.fitBounds(bounds.pad(0.15), { maxZoom: 12 });
    }

    window.setTimeout(() => this.map?.invalidateSize(), 0);
  }

  private clearMarkers(): void {
    if (!this.map) {
      return;
    }

    for (const marker of this.markers) {
      marker.removeFrom(this.map);
    }

    this.markers = [];
  }
}
