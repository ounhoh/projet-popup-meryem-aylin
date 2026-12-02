import { Injectable, inject, signal } from '@angular/core';
import { User } from '@supabase/supabase-js';

import { Database } from '../data/database.types';
import { EventReview, isEventInPast, PopUpEvent } from '../models/event.model';
import { SupabaseService } from './supabase.service';

export type EventReviewAccess =
  | 'checking'
  | 'login-required'
  | 'event-future'
  | 'not-participant'
  | 'eligible'
  | 'already-reviewed'
  | 'error';

type ReviewRow = Database['public']['Tables']['event_reviews']['Row'];
type DemoReviewRow = Database['public']['Tables']['event_review_demos']['Row'];
type PublicReviewRow = Pick<
  ReviewRow,
  'id' | 'event_id' | 'author_name' | 'rating' | 'comment' | 'created_at'
>;

@Injectable({ providedIn: 'root' })
export class EventReviewsService {
  private readonly client = inject(SupabaseService).client;

  readonly reviews = signal<Record<string, EventReview[]>>({});
  readonly access = signal<Record<string, EventReviewAccess>>({});
  readonly loading = signal<Record<string, boolean>>({});
  readonly errors = signal<Record<string, string>>({});
  readonly unavailable = signal<Record<string, boolean>>({});

  private readonly accessChecks = new Map<string, number>();

  async loadReviews(eventId: string): Promise<void> {
    this.loading.update((state) => ({ ...state, [eventId]: true }));
    this.setError(eventId, '');

    try {
      const [reviewsResult, demosResult] = await Promise.all([
        this.client
          .from('event_reviews')
          .select('id, event_id, author_name, rating, comment, created_at')
          .eq('event_id', eventId)
          .order('created_at', { ascending: false }),
        this.client
          .from('event_review_demos')
          .select('id, event_id, author_name, rating, comment, created_at')
          .eq('event_id', eventId)
          .order('created_at', { ascending: false })
      ]);

      const tableUnavailable = this.isMissingTable(reviewsResult.error);
      this.unavailable.update((state) => ({ ...state, [eventId]: tableUnavailable }));

      if (reviewsResult.error && !tableUnavailable) {
        this.setError(eventId, 'Impossible de charger les avis pour le moment.');
      }
      if (demosResult.error && !this.isMissingTable(demosResult.error)) {
        this.setError(eventId, 'Impossible de charger les avis pour le moment.');
      }

      const reviews = (reviewsResult.data ?? []).map((row) => this.toEventReview(row, false));
      const demos = (demosResult.data ?? []).map((row) => this.toDemoReview(row));
      this.reviews.update((state) => ({
        ...state,
        [eventId]: [...reviews, ...demos].sort(
          (left, right) => right.createdAt.localeCompare(left.createdAt)
        )
      }));
    } catch {
      this.setError(eventId, 'Impossible de charger les avis pour le moment.');
    } finally {
      this.loading.update((state) => ({ ...state, [eventId]: false }));
    }
  }

  async checkAccess(event: PopUpEvent, user: User | null): Promise<void> {
    const requestId = (this.accessChecks.get(event.id) ?? 0) + 1;
    this.accessChecks.set(event.id, requestId);
    this.access.update((state) => ({ ...state, [event.id]: 'checking' }));
    this.setError(event.id, '');

    if (!user) {
      this.setAccessIfCurrent(event.id, requestId, 'login-required');
      return;
    }

    if (!isEventInPast(event.dateIso)) {
      this.setAccessIfCurrent(event.id, requestId, 'event-future');
      return;
    }

    if (this.unavailable()[event.id] || !this.isDatabaseEventId(event.id)) {
      this.setError(event.id, 'Les avis ne sont pas encore disponibles pour cet événement.');
      this.setAccessIfCurrent(event.id, requestId, 'error');
      return;
    }

    try {
      const { data: canReview, error: accessError } = await this.client.rpc('can_review_event', {
        p_event_id: event.id
      });
      if (accessError) {
        if (this.isMissingReviewSetup(accessError)) {
          this.unavailable.update((state) => ({ ...state, [event.id]: true }));
        }
        throw new Error('Impossible de vérifier les conditions de publication.');
      }
      if (!this.isCurrentCheck(event.id, requestId)) {
        return;
      }
      if (!canReview) {
        this.setAccessIfCurrent(event.id, requestId, 'not-participant');
        return;
      }

      const { data: hasReviewed, error: reviewError } = await this.client.rpc('has_reviewed_event', {
        p_event_id: event.id
      });
      if (reviewError) {
        if (this.isMissingReviewSetup(reviewError)) {
          this.unavailable.update((state) => ({ ...state, [event.id]: true }));
        }
        throw new Error('Impossible de vérifier les conditions de publication.');
      }
      if (!this.isCurrentCheck(event.id, requestId)) {
        return;
      }

      this.setAccessIfCurrent(
        event.id,
        requestId,
        hasReviewed ? 'already-reviewed' : 'eligible'
      );
    } catch (error) {
      if (this.isCurrentCheck(event.id, requestId)) {
        this.setError(
          event.id,
          error instanceof Error ? error.message : 'Impossible de vérifier les conditions de publication.'
        );
        this.setAccessIfCurrent(event.id, requestId, 'error');
      }
    }
  }

  async submitReview(
    event: PopUpEvent,
    user: User | null,
    authorName: string,
    rating: number,
    comment: string
  ): Promise<void> {
    const cleanComment = comment.trim();
    const cleanAuthor = authorName.trim();
    if (!user || this.access()[event.id] !== 'eligible') {
      throw new Error('Vous pourrez laisser un avis après avoir participé à cet événement.');
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error('Choisis une note de 1 à 5.');
    }
    if (!cleanComment) {
      throw new Error('Le commentaire est obligatoire.');
    }

    const { data, error } = await this.client
      .from('event_reviews')
      .insert({
        event_id: event.id,
        user_id: user.id,
        author_name: cleanAuthor || 'Participant',
        rating,
        comment: cleanComment
      })
      .select('id, event_id, author_name, rating, comment, created_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        this.access.update((state) => ({ ...state, [event.id]: 'already-reviewed' }));
        throw new Error('Tu as déjà publié un avis pour cet événement.');
      }
      if (error.code === '42501') {
        throw new Error('Vous pourrez laisser un avis après avoir participé à cet événement.');
      }
      if (this.isMissingReviewSetup(error)) {
        this.unavailable.update((state) => ({ ...state, [event.id]: true }));
        this.setAccessIfCurrent(event.id, this.accessChecks.get(event.id) ?? 0, 'error');
        throw new Error('Les avis ne sont pas encore disponibles pour cet événement.');
      }
      throw new Error('Impossible d’enregistrer ton avis pour le moment.');
    }

    const review = this.toEventReview(data, false);
    this.reviews.update((state) => ({
      ...state,
      [event.id]: [review, ...(state[event.id] ?? [])]
    }));
    this.access.update((state) => ({ ...state, [event.id]: 'already-reviewed' }));
  }

  reviewsFor(eventId: string): EventReview[] {
    return this.reviews()[eventId] ?? [];
  }

  averageRating(eventId: string): string | null {
    const reviews = this.reviewsFor(eventId);
    if (reviews.length === 0) {
      return null;
    }
    const average = reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;
    return average.toFixed(1).replace('.', ',');
  }

  private isDatabaseEventId(eventId: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId);
  }

  private isMissingTable(error: { code?: string } | null): boolean {
    return error?.code === 'PGRST205' || error?.code === '42P01';
  }

  private isMissingReviewSetup(error: { code?: string } | null): boolean {
    return this.isMissingTable(error) || error?.code === 'PGRST202' || error?.code === '42883';
  }

  private toEventReview(row: PublicReviewRow, isDemo: boolean): EventReview {
    const createdAt = row.created_at;
    return {
      id: row.id,
      eventId: row.event_id,
      author: row.author_name,
      rating: row.rating,
      comment: row.comment,
      createdAt,
      dateLabel: new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(createdAt)),
      isDemo
    };
  }

  private toDemoReview(row: DemoReviewRow): EventReview {
    const createdAt = row.created_at;
    return {
      id: row.id,
      eventId: row.event_id,
      author: row.author_name,
      rating: row.rating,
      comment: row.comment,
      createdAt,
      dateLabel: new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(createdAt)),
      isDemo: true
    };
  }

  private isCurrentCheck(eventId: string, requestId: number): boolean {
    return this.accessChecks.get(eventId) === requestId;
  }

  private setAccessIfCurrent(
    eventId: string,
    requestId: number,
    access: EventReviewAccess
  ): void {
    if (this.isCurrentCheck(eventId, requestId)) {
      this.access.update((state) => ({ ...state, [eventId]: access }));
    }
  }

  private setError(eventId: string, message: string): void {
    this.errors.update((state) => {
      const next = { ...state };
      if (message) {
        next[eventId] = message;
      } else {
        delete next[eventId];
      }
      return next;
    });
  }
}
