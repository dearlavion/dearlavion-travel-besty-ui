// Real-backend environment — used by `yarn start:dev` (ng serve --configuration=dev).
// Points at locally-running services. apiUrl is :4000; the Spring store engine listens on :4010,
// so change it to use that one.
// Login goes to the real auth service (authUrl below), which issues the token the store API verifies.
export const environment = {
  production: false,
  useMockData: false,
  apiUrl: 'http://localhost:4000',
  // Manual proof-of-payment verification service.
  paymentUrl: 'http://localhost:4001',
  // Real auth-service-v2 (username/email + password login, issues the JWT store-engine verifies).
  authUrl: 'http://localhost:9081',
  // dearlavion-notification-service (Java v1) — only used for "Email my kit" today. Verifies the
  // same bearer token against authUrl, so no separate login step is needed.
  notificationUrl: 'http://localhost:8083',
  // dearlavion-spring-master-data-service — source of truth for reference data (destinations,
  // seasons, activities, etc.), used by the admin Master Data page.
  masterDataUrl: 'http://localhost:4012',
  // Which tenant this app is — sent as the X-Customer header on auth calls (one auth instance
  // serves many customers, each with its own authentication-<customer> DB).
  customer: 'travelbesty',
};
