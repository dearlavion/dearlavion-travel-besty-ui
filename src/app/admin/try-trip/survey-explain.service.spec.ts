import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { ExplainAnswers, ExplainResponse, SurveyExplainService } from './survey-explain.service';

describe('SurveyExplainService', () => {
  let service: SurveyExplainService;
  let http: HttpTestingController;

  const answers: ExplainAnswers = {
    destinations: ['Beach'],
    season: 'Summer',
    party: 'Solo',
    duration: 'day',
    activities: [],
    priorityCategories: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SurveyExplainService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the answers to the admin explain endpoint', () => {
    let result: ExplainResponse | undefined;
    service.explain(answers).subscribe((res) => (result = res));

    const req = http.expectOne(`${environment.apiUrl}/admin/survey/explain`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(answers);

    const body: ExplainResponse = {
      answers,
      catalogBuiltAt: '2026-12-08T00:00:00Z',
      catalogProducts: 3,
      explanation: { targetSize: 10, kit: [], excluded: [], nothingMatched: [], noRoom: [], neverRecommendable: [] },
    };
    req.flush(body);
    expect(result).toEqual(body);
  });
});
