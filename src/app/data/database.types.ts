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
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
