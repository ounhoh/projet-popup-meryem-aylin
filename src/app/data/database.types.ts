import { EventCategory } from '../models/event.model';

export interface Database {
  public: {
    Tables: {
      events: {
        Row: {
          id: string;
          title: string;
          organizer_name: string;
          category: EventCategory;
          type: string;
          city: string;
          location: string;
          lat: number;
          lng: number;
          date: string;
          time: string;
          image: string;
          image_alt: string;
          description: string;
          ticket_price_cents: number | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          organizer_name: string;
          category: EventCategory;
          type: string;
          city: string;
          location: string;
          lat: number;
          lng: number;
          date: string;
          time: string;
          image: string;
          image_alt: string;
          description: string;
          ticket_price_cents?: number | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          title?: string;
          organizer_name?: string;
          category?: EventCategory;
          type?: string;
          city?: string;
          location?: string;
          lat?: number;
          lng?: number;
          date?: string;
          time?: string;
          image?: string;
          image_alt?: string;
          description?: string;
          ticket_price_cents?: number | null;
        };
        Relationships: [];
      };
      payment_orders: {
        Row: {
          stripe_session_id: string;
          event_id: string;
          user_id: string;
          amount_cents: number;
          currency: string;
          created_at: string;
        };
        Insert: {
          stripe_session_id: string;
          event_id: string;
          user_id: string;
          amount_cents: number;
          currency: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      event_registrations: {
        Row: {
          id: string;
          event_id: string;
          user_id: string | null;
          participant_name: string;
          participant_email: string;
          status: 'confirmed' | 'waitlist';
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          user_id?: string | null;
          participant_name: string;
          participant_email: string;
          status: 'confirmed' | 'waitlist';
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      stand_reservations: {
        Row: {
          id: string;
          event_id: string;
          stand_label: string;
          stand_size: string;
          stand_price_eur: number;
          user_id: string | null;
          exhibitor_name: string;
          exhibitor_email: string;
          brand_name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          stand_label: string;
          stand_size: string;
          stand_price_eur: number;
          user_id?: string | null;
          exhibitor_name: string;
          exhibitor_email: string;
          brand_name: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      event_registration_counts: {
        Row: { event_id: string; status: 'confirmed' | 'waitlist'; total: number };
        Relationships: [];
      };
      stand_reservation_counts: {
        Row: { event_id: string; stand_label: string; total: number };
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
