import { RenderMode, ServerRoute } from '@angular/ssr';

// Homelab build only (angular.json "homelab" file replacement): render everything in the browser.
// Prerendering would call the same-origin API paths (/api/store), which have no server at build
// time, and the build would fail with a timeout.
export const serverRoutes: ServerRoute[] = [{ path: '**', renderMode: RenderMode.Client }];
