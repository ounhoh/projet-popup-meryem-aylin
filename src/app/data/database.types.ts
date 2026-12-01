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
          seller_space_count: number;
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
          seller_space_count?: number;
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
          seller_space_count?: number;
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
      seller_space_reservations: {
        Row: { event_id: string; user_id: string; status: 'pending' | 'paid' | 'expired' };
        Insert: {
          event_id: string;
          user_id: string;
          attempt_id?: string;
          status: 'pending' | 'paid' | 'expired';
          stripe_session_id?: string | null;
          expires_at: number;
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
      seller_space_availability: {
        Row: { event_id: string; seller_space_count: number; available: number };
        Relationships: [];
      };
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
