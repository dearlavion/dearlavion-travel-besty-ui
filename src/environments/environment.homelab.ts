// Homelab build — used by `ng build --configuration homelab` (.github/workflows/homelab-dev.yml).
// The URLs are same-origin paths: the browser only talks to the UI's nginx, which forwards them
// inside the cluster (dearlavion-homelab, ansible/roles/travel_besty_ui). So no public API
// hostnames are needed and the auth service stays private.
export const environment = {
  production: true,
  useMockData: false,
  // -> store engine
  apiUrl: '/api/store',
  // -> auth service (nginx exposes only login, register, me and admin/users)
  authUrl: '/api/auth',
  // Not deployed in the homelab yet.
  paymentUrl: '',
  notificationUrl: '/api/notification',
  // The option lists (destinations, seasons ...) are part of the store engine, so same path.
  masterDataUrl: '/api/store',
  customer: 'travelbesty',
};
