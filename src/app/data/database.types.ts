import { EventCategory } from '../models/event.model';

export interface Database {
  public: {
    Tables: {
      events: {
        Row: {
          id: string;
          event_key: string;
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
          stand_rental_enabled: boolean;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_key?: string;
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
          stand_rental_enabled?: boolean;
          created_by: string | null;
          created_at?: string;
        };
        Update: {
          event_key?: string;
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
          stand_rental_enabled?: boolean;
          created_by?: string | null;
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
      event_participation_cancellations: {
        Row: {
          event_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          event_id: string;
          user_id: string;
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
          brand_name: string | null;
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
          brand_name?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      event_reviews: {
        Row: {
          id: string;
          event_id: string;
          user_id: string;
          author_name: string;
          rating: number;
          comment: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          user_id: string;
          author_name: string;
          rating: number;
          comment: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      event_review_demos: {
        Row: {
          id: string;
          event_id: string;
          author_name: string;
          rating: number;
          comment: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          author_name: string;
          rating: number;
          comment: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      can_review_event: {
        Args: { p_event_id: string };
        Returns: boolean;
      };
      has_reviewed_event: {
        Args: { p_event_id: string };
        Returns: boolean;
      };
      cancel_event_registration: {
        Args: { p_event_id: string };
        Returns: boolean;
      };
      cancel_paid_participation: {
        Args: { p_event_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
