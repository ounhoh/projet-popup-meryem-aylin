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
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
