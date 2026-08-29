import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BuiltKit, TravelKitService } from './travel-kit.service';

const STORAGE_KEY = 'travelbesty.currentKit';

const kit: BuiltKit = {
  items: [{ label: 'Polarized Sunglasses', productId: 'polarized-sunglasses' }],
  summary: 'Built for your long Summer trip',
};

describe('TravelKitService', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('survives the full page load that logging in performs', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    TestBed.inject(TravelKitService).setKit(kit);

    // Logging in ends in window.location.href, which tears down the app and rebuilds every
    // root-provided service — simulated here by constructing a fresh one.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const afterReload = TestBed.inject(TravelKitService);

    expect(afterReload.currentKit()?.items[0].productId).toBe('polarized-sunglasses');
  });

  it('starts empty when nothing was built', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    expect(TestBed.inject(TravelKitService).currentKit()).toBeNull();
  });

  it('discards a stored kit it cannot parse rather than stranding the shopper', () => {
    window.sessionStorage.setItem(STORAGE_KEY, '{not json');
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

    expect(TestBed.inject(TravelKitService).currentKit()).toBeNull();
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clear() removes it from storage too, so it cannot come back on reload', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const service = TestBed.inject(TravelKitService);
    service.setKit(kit);
    service.clear();

    expect(service.currentKit()).toBeNull();
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
