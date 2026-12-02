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

import {
  EVENT_CITY_COORDINATES,
  EventCity,
  EventCoordinates
} from '../../../models/event.model';

const FRANCE_CENTER: L.LatLngExpression = [46.6, 2.4];

@Component({
  selector: 'app-location-picker',
  standalone: true,
  templateUrl: './location-picker.component.html',
  styleUrl: './location-picker.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LocationPickerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapContainer', { static: true })
  private readonly mapContainer!: ElementRef<HTMLDivElement>;

  @Input() city: EventCity | '' = '';
  @Input() selectedCoordinates: EventCoordinates | null = null;
  @Output() readonly coordinatesSelected = new EventEmitter<EventCoordinates>();

  private map: L.Map | null = null;
  private marker: L.CircleMarker | null = null;

  ngAfterViewInit(): void {
    this.map = L.map(this.mapContainer.nativeElement, {
      minZoom: 5,
      maxZoom: 18,
      scrollWheelZoom: false
    }).setView(this.center(), this.city ? 12 : 5.5);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
    }).addTo(this.map);

    this.map.on('click', (event: L.LeafletMouseEvent) => {
      if (!this.city) {
        return;
      }

      this.coordinatesSelected.emit({
        lat: Number(event.latlng.lat.toFixed(6)),
        lng: Number(event.latlng.lng.toFixed(6))
      });
    });

    this.updateMarker();
    window.setTimeout(() => this.map?.invalidateSize(), 0);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.map) {
      return;
    }

    if (changes['city']) {
      this.map.setView(this.center(), this.city ? 12 : 5.5);
      this.marker?.removeFrom(this.map);
      this.marker = null;
    }

    if (changes['selectedCoordinates']) {
      this.updateMarker();
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
    this.marker = null;
  }

  private center(): L.LatLngExpression {
    return this.city ? EVENT_CITY_COORDINATES[this.city] : FRANCE_CENTER;
  }

  private updateMarker(): void {
    if (!this.map) {
      return;
    }

    if (!this.selectedCoordinates) {
      this.marker?.removeFrom(this.map);
      this.marker = null;
      return;
    }

    if (this.marker) {
      this.marker.setLatLng([this.selectedCoordinates.lat, this.selectedCoordinates.lng]);
      return;
    }

    this.marker = L.circleMarker(
      [this.selectedCoordinates.lat, this.selectedCoordinates.lng],
      {
        radius: 9,
        color: '#fffdf9',
        weight: 3,
        fillColor: '#c8694e',
        fillOpacity: 1
      }
    ).addTo(this.map);
  }
}
