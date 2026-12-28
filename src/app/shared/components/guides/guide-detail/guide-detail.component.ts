import { PublicFooterComponent } from '../../public-footer/public-footer.component';
import { Component, computed, effect, inject, input, RESPONSE_INIT, signal } from '@angular/core';
import { GuideDetail } from '../../../models/guide.interface';
import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { SeoService } from '../../../services/seo.service';
import { PublicNavComponent } from '../../public-nav/public-nav.component';
import { environment } from '../../../../../environments/environment';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { TripService } from '../../../services/trip.service';
import { AnalyticsService } from '../../../services/analytics.service';
import { DatePipe, NgOptimizedImage } from '@angular/common';
import { GuideCardComponent } from '../../guide-card/guide-card.component';

@Component({
    selector: 'app-guide-detail',
    imports: [PublicFooterComponent, PublicNavComponent, RouterModule, NgOptimizedImage, GuideCardComponent, DatePipe],
    templateUrl: './guide-detail.component.html',
    styleUrl: './guide-detail.component.css',
})
export class GuideDetailComponent {
    slug = input.required<string>();

    apiUrl = environment.apiUrl;

    private responseInit = inject(RESPONSE_INIT, {
        optional: true
    });
    private seo = inject(SeoService);
    private auth = inject(AuthService);
    private tripService = inject(TripService);
    private analytics = inject(AnalyticsService);
    private router = inject(Router);

    isLoggedIn = this.auth.isLoggedIn;
    copying = signal(false);
    copyError = signal('');

    customize(): void {
        this.analytics.event('guide_customize', { guide: this.slug(), logged_in: this.isLoggedIn() });
        if (!this.isLoggedIn()) {
            this.tripService.setPendingCopy('guide', this.slug());
            this.router.navigate(['/signup']);
            return;
        }
        this.copying.set(true);
        this.copyError.set('');
        this.tripService.createTripFromGuide(this.slug()).subscribe({
            next: (tripId) => this.router.navigate(['/app/trips', tripId]),
            error: () => {
                this.copying.set(false);
                this.copyError.set("Couldn't copy this itinerary. Please try again.");
            },
        });
    }

    city = computed(() => this.guide.value()?.destination.split(',')[0])
    places = computed(() => { const g = this.guide.value(); return g ? placesToVisit(g) : []; });
    notFound = computed(() => (this.guide.error() as HttpErrorResponse | undefined)?.status === 404);
    guide = httpResource<GuideDetail>(() => `/guides/${this.slug()}`);

   constructor() {
  effect(() => {
    if (this.notFound()) {
      this.seo.update({
        title: 'Guide not found',
        description: 'This itinerary is no longer available. Browse other India guides on Roamwise.',
        path: `/guides/${this.slug()}`,
        noindex: true,
      });
      if (this.responseInit) {
        this.responseInit.status = 404; // server only: real HTTP 404 for Google
      }
      return;
    }

    if (this.guide.hasValue()) {
      const guide = this.guide.value();
      this.seo.update({
        title: searchTitle(guide),
        description: searchDescription(guide),
        path: `/guides/${guide.slug}`,
        image: this.heroImage(guide),
      });
      this.seo.setJsonLd(this.buildJsonLd(guide)); // must come after update()
    }
  });
}

    // Trip plans in India get passed around in WhatsApp groups; each share is a free visit
    whatsappShare(g: GuideDetail): string {
        return 'https://wa.me/?text=' + encodeURIComponent(`${g.title} – free day-by-day plan with map: ${environment.siteUrl}guides/${g.slug}`);
    }

    analyticsShare(): void {
        this.analytics.event('guide_share_whatsapp', { guide: this.slug() });
    }

    // Turns the Google photo reference into a real, public image URL
    heroImage(g: GuideDetail): string {
        if (!g.heroImageUrl) {
            return `${environment.siteUrl}og-image.jpg`;
        }
        return `${environment.siteUrl}api/places/photo?photoReference=${encodeURIComponent(g.heroImageUrl)}`;
    }

    private buildJsonLd(g: GuideDetail) {
        const pageUrl = `${environment.siteUrl}guides/${g.slug}`;
        const org = {
            '@type': 'Organization',
            '@id': `${environment.siteUrl}#organization`,
            name: 'Roamwise',
            url: `${environment.siteUrl}`,
            logo: `${environment.siteUrl}logo.png`,
        };

        return {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'Article',
                    '@id': `${pageUrl}#article`,
                    mainEntityOfPage: pageUrl,
                    headline: g.title,
                    description: g.metaDescription,
                    about: { '@type': 'Place', name: g.destination },
                    image: this.heroImage(g),
                    author: org,
                    publisher: org,
                    ...(g.createdAt && { datePublished: g.createdAt }),
                    ...(g.updatedAt && { dateModified: g.updatedAt }),
                },
                {
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        {
                            '@type': 'ListItem',
                            position: 1,
                            name: 'Home',
                            item: `${environment.siteUrl}`,
                        },
                        {
                            '@type': 'ListItem',
                            position: 2,
                            name: 'Guides',
                            item: `${environment.siteUrl}guides`,
                        },
                        {
                            '@type': 'ListItem',
                            position: 3,
                            name: g.title,
                            item: pageUrl,
                        },
                    ],
                },
                ...(g.travelInfo?.faqs?.length
                    ? [{
                        '@type': 'FAQPage',
                        '@id': `${pageUrl}#faq`,
                        mainEntity: g.travelInfo.faqs.map((f) => ({
                            '@type': 'Question',
                            name: f.question,
                            acceptedAnswer: { '@type': 'Answer', text: f.answer },
                        })),
                    }]
                    : []),
            ],
        };
    }
}

// Search Console shows people search "X itinerary for N days", "places to visit in X in N days"
// and "X trip plan", so the search title and description cover all three wordings.
const cityOf = (g: GuideDetail) => g.destination.split(',')[0].trim();

// Schedule entries like "Lunch Break" or "Departure from Kaza" belong in the day plan, not in "places to visit"
const NOT_A_PLACE = /^(lunch|dinner|breakfast|return to|departure from|arrival at)\b/i;

export function placesToVisit(g: GuideDetail): { name: string; day: number; about?: string }[] {
    const seen = new Set<string>();
    const about = new Map((g.travelInfo?.places ?? []).map((p) => [p.name.trim().toLowerCase(), p.about]));
    return g.days.flatMap((d, i) => d.activities.map((a) => ({ name: a.name, day: d.dayNo ?? i + 1 })))
        .filter((p) => !NOT_A_PLACE.test(p.name) && !seen.has(p.name) && seen.add(p.name))
        .map((p) => ({ ...p, about: about.get(p.name.trim().toLowerCase()) }));
}

export function searchTitle(g: GuideDetail): string {
    const n = g.days.length;
    return `${cityOf(g)} Itinerary for ${n} Day${n === 1 ? '' : 's'}: Places to Visit, Map & Budget`;
}

export function searchDescription(g: GuideDetail): string {
    const n = g.days.length;
    const top = placesToVisit(g).slice(0, 3).map((p) => p.name).join(', ');
    const text = `${n}-day ${cityOf(g)} trip plan: ${top}. Day-by-day map, ₹ budget, where to stay & what to eat.`;
    return text.length <= 160 ? text : text.slice(0, 157).replace(/[ ,]+\S*$/, '') + '…';
}
