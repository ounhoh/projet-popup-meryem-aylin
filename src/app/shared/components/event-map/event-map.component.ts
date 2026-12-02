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

    const boundsPoints: [number, number][] = [];
    const markerLocations = this.getMarkerLocations(this.events);

    for (const { event, coordinates } of markerLocations) {
      boundsPoints.push([coordinates.lat, coordinates.lng]);
      const marker = L.circleMarker(
        [coordinates.lat, coordinates.lng],
        {
          radius: 10,
          color: '#fffdf9',
          weight: 3,
          fillColor: '#c8694e',
          fillOpacity: 1
        }
      );

      const tooltip = document.createElement('span');
      tooltip.textContent = `${event.title} · ${event.city}`;
      marker.bindTooltip(tooltip, {
        direction: 'top',
        offset: L.point(0, -8),
        opacity: 0.96
      });

      const content = document.createElement('div');
      content.className = 'map-event-group';
      const heading = document.createElement('strong');
      heading.textContent = event.title;
      const location = document.createElement('span');
      location.textContent = `${event.location} · ${event.date} · ${event.time}`;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Voir les informations';
      button.addEventListener('click', () => {
        marker.closePopup();
        this.eventSelected.emit(event);
      });
      content.append(heading, location, button);

      marker.bindPopup(content, { maxHeight: 260 });
      marker.on('click', () => this.eventSelected.emit(event));
      marker.addTo(this.map);
      this.markers.push(marker);
    }

    const bounds = L.latLngBounds(boundsPoints);

    if (markerLocations.length === 1) {
      this.map.setView(
        [markerLocations[0].coordinates.lat, markerLocations[0].coordinates.lng],
        12
      );
    } else {
      this.map.fitBounds(bounds.pad(0.15), { maxZoom: 12 });
    }

    window.setTimeout(() => this.map?.invalidateSize(), 0);
  }

  private getMarkerLocations(events: PopUpEvent[]): Array<{ event: PopUpEvent; coordinates: { lat: number; lng: number } }> {
    const clusters: PopUpEvent[][] = [];
    for (const event of events) {
      const cluster = clusters.find((items) =>
        items.some((item) => this.distanceBetween(item.coordinates, event.coordinates) < 35)
      );
      if (cluster) {
        cluster.push(event);
      } else {
        clusters.push([event]);
      }
    }

    return clusters.flatMap((cluster) =>
      cluster.map((event, index) => {
        if (cluster.length === 1) {
          return { event, coordinates: event.coordinates };
        }

        const radiusMeters = 35 + cluster.length * 5;
        const angle = (2 * Math.PI * index) / cluster.length;
        const latitudeOffset = (radiusMeters * Math.cos(angle)) / 111_320;
        const longitudeOffset =
          (radiusMeters * Math.sin(angle)) /
          (111_320 * Math.cos((event.coordinates.lat * Math.PI) / 180));

        return {
          event,
          coordinates: {
            lat: event.coordinates.lat + latitudeOffset,
            lng: event.coordinates.lng + longitudeOffset
          }
        };
      })
    );
  }

  private distanceBetween(
    first: { lat: number; lng: number },
    second: { lat: number; lng: number }
  ): number {
    const meanLatitude = ((first.lat + second.lat) / 2) * (Math.PI / 180);
    const latitudeDistance = (first.lat - second.lat) * 111_320;
    const longitudeDistance = (first.lng - second.lng) * 111_320 * Math.cos(meanLatitude);
    return Math.hypot(latitudeDistance, longitudeDistance);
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
