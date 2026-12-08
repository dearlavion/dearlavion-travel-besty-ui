import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** The trip answers the survey sends; same shape as POST /survey/recommendations. */
export interface ExplainAnswers {
  destinations: string[];
  season: string;
  party: string;
  partySize?: number;
  /** Duration's stable code (day | short | medium | long), never its display label. */
  duration: string;
  activities: string[];
  transportation?: string;
  gender?: string;
  priorityCategories: string[];
}

export interface ExplainReason {
  text: string;
  points: number;
}

export interface ExplainPick {
  label: string;
  productId: string;
  category: string | null;
  score: number;
  reasons: ExplainReason[];
}

/** A product the kit left out. `score` is null when it was excluded before scoring. */
export interface ExplainSkipped {
  productId: string;
  name: string;
  category: string | null;
  reason: string;
  score: number | null;
}

export interface ExplainResponse {
  answers: ExplainAnswers;
  catalogBuiltAt: string;
  catalogProducts: number;
  explanation: {
    targetSize: number;
    kit: ExplainPick[];
    excluded: ExplainSkipped[];
    nothingMatched: ExplainSkipped[];
    noRoom: ExplainSkipped[];
    neverRecommendable: ExplainSkipped[];
  };
}

/** "Try a trip" for admins: what the survey would recommend for these answers, and why every other
 * product is not in the kit. Reads only (needs the `BASIC_READ` permission); only exists on the real
 * backend, so there is no mock-mode equivalent. */
@Injectable({ providedIn: 'root' })
export class SurveyExplainService {
  private readonly http = inject(HttpClient);

  explain(answers: ExplainAnswers): Observable<ExplainResponse> {
    return this.http.post<ExplainResponse>(`${environment.apiUrl}/admin/survey/explain`, answers);
  }
}
