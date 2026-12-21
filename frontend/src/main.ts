import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, UrlSerializer, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { isReviewSite, SiteUrlSerializer } from './app/site';
import { Shell } from './app/shell';
import { Landing } from './app/landing';
import { Setup } from './app/setup';
import { Dashboard } from './app/workspace/dashboard';
import { ReportsComponent } from './app/workspace/reports';
import { SettingsComponent } from './app/workspace/settings';
import { WorkspaceComponent } from './app/workspace/workspace';

bootstrapApplication(Shell, {
  providers: [
    provideRouter([
      { path: '', component: Landing },
      { path: 'dashboard', component: Dashboard },
      { path: 'workspace', component: WorkspaceComponent },
      { path: 'reports', component: ReportsComponent },
      { path: 'settings', component: SettingsComponent },
      { path: 'setup', component: Setup },
      { path: '**', redirectTo: '' },
    ], withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    ...(isReviewSite() ? [{ provide: UrlSerializer, useValue: new SiteUrlSerializer() }] : []),
  ],
}).catch(() => {
  document.body.textContent = 'Could not open RigaLens. Please reload this page.';
});
