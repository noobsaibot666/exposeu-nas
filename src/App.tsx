import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import HomeV2 from './pages/HomeV2'
import { ThemeProvider } from './ThemeContext'
import { Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import AnalyticsConsentBanner from './components/AnalyticsConsentBanner'
import { trackEvent, trackPageView, useGlobalClickTracking } from './utils/analytics'
import LocaleSwitcher from './components/LocaleSwitcher'
import ThemeToggle from './components/ThemeToggle'
import { usePageMeta } from './i18n/pageMeta'
import { useTranslation } from './i18n/LocaleProvider'
import { lazyWithReload } from './utils/lazyWithReload'

// Home stays in the main bundle (most visits land there); every other page is
// its own chunk, loaded on first navigation (V2-022).
const About = lazyWithReload(() => import('./pages/About'))
const BrandAgency = lazyWithReload(() => import('./pages/BrandAgency'))
const CallSession = lazyWithReload(() => import('./pages/CallSession'))
const ConcertsEvents = lazyWithReload(() => import('./pages/ConcertsEvents'))
const Contact = lazyWithReload(() => import('./pages/Contact'))
const ContactSuccess = lazyWithReload(() => import('./pages/ContactSuccess'))
const ExhibitionGallery = lazyWithReload(() => import('./pages/ExhibitionGallery'))
const Impressum = lazyWithReload(() => import('./pages/Impressum'))
const ArtistSessions = lazyWithReload(() => import('./pages/ArtistSessions'))
const Portfolio = lazyWithReload(() => import('./pages/Portfolio'))
const Services = lazyWithReload(() => import('./pages/Services'))
const NotFound = lazyWithReload(() => import('./pages/NotFound'))
const BrandAgencyLanding = lazyWithReload(() => import('./pages/BrandAgencyLanding'))
const ConcertsBerlin = lazyWithReload(() => import('./pages/ConcertsBerlin'))
const ExhibitionGalleryLanding = lazyWithReload(() => import('./pages/ExhibitionGalleryLanding'))
const PricingRequest = lazyWithReload(() => import('./pages/PricingRequest'))
const PricingRequestSuccess = lazyWithReload(() => import('./pages/PricingRequestSuccess'))
const ReleaseContentKit = lazyWithReload(() => import('./pages/ReleaseContentKit'))
const PopupsLanding = lazyWithReload(() => import('./pages/PopupsLanding'))
const GalleryMuseumLanding = lazyWithReload(() => import('./pages/GalleryMuseumLanding'))
const ArtistMusicianLanding = lazyWithReload(() => import('./pages/ArtistMusicianLanding'))
const Privacy = lazyWithReload(() => import('./pages/Privacy'))
const PhotoConsent = lazyWithReload(() => import('./pages/PhotoConsent'))
const Terms = lazyWithReload(() => import('./pages/Terms'))
const DataDeletion = lazyWithReload(() => import('./pages/DataDeletion'))
const ProjectDetail = lazyWithReload(() => import('./pages/ProjectDetail'))
const PackagePage = lazyWithReload(() => import('./pages/PackagePage'))

// Resets scroll on navigation *before* the incoming page's own layout effects
// run: React runs layout effects for earlier siblings first, and this sits
// before <Routes>. Pages that create ScrollTriggers on mount (projects,
// portfolio, campaign pages) would otherwise measure them while still scrolled
// to the previous page's position (V2-035: that crashed project-to-project
// navigation).
function RouteScrollReset() {
  const { pathname } = useLocation()
  const isFirst = useRef(true)
  useLayoutEffect(() => {
    if (isFirst.current) {
      isFirst.current = false
      return
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}

function App() {
  const location = useLocation()
  const isEnglishOnlyLegalPage = ['/terms', '/data-deletion'].some(
    (path) => location.pathname === path || location.pathname === `/de${path}`,
  )
  const contentRef = useRef<HTMLDivElement>(null)
  const isFirstRender = useRef(true)
  const { t } = useTranslation()

  usePageMeta()
  useGlobalClickTracking()

  // Centralized scroll reset + micro-transition on route change
  useLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    const el = contentRef.current
    if (!el) return
    // Apply entering class before paint
    el.classList.add('is-entering')
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
    // Remove after one frame to trigger the CSS transition
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        el.classList.remove('is-entering')
      })
    })
  }, [location.pathname])

  useEffect(() => {
    const path = location.pathname + location.search
    const previousPath = sessionStorage.getItem('analytics_prev_path') ?? 'direct'

    trackPageView(path, { previous_path: previousPath })
    trackEvent('route_change', 'navigation', path, undefined, { from_path: previousPath, to_path: path })
    sessionStorage.setItem('analytics_prev_path', path)
  }, [location])

  useEffect(() => {
    const checkpoints = [25, 50, 75, 100]
    const fired = new Set<number>()
    const path = location.pathname + location.search

    const onScroll = () => {
      const doc = document.documentElement
      const scrollable = doc.scrollHeight - window.innerHeight
      if (scrollable <= 0) return
      const progress = Math.round((window.scrollY / scrollable) * 100)

      checkpoints.forEach((checkpoint) => {
        if (progress >= checkpoint && !fired.has(checkpoint)) {
          fired.add(checkpoint)
          trackEvent('scroll_depth', 'engagement', `${checkpoint}%`, checkpoint, { page_path: path })
        }
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [location.pathname, location.search])

  useEffect(() => {
    const path = location.pathname + location.search
    const time30 = window.setTimeout(() => {
      trackEvent('engaged_30s', 'engagement', path, 30, { page_path: path })
    }, 30000)
    const time90 = window.setTimeout(() => {
      trackEvent('engaged_90s', 'engagement', path, 90, { page_path: path })
    }, 90000)

    return () => {
      window.clearTimeout(time30)
      window.clearTimeout(time90)
    }
  }, [location.pathname, location.search])

  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      trackEvent('js_error', 'stability', event.message || 'unknown', undefined, {
        file: event.filename || 'unknown',
        line: event.lineno || 0,
      })
    }

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason instanceof Error ? event.reason.message : String(event.reason ?? 'unknown')
      trackEvent('promise_rejection', 'stability', reason)
    }

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onUnhandledRejection)

    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
    }
  }, [])

  return (
    <ThemeProvider>
      <div className="page">
        <a className="skip-link" href="#main">{t('common.skipToContent')}</a>
        <AnalyticsConsentBanner />
        {location.pathname !== '/consent' && !isEnglishOnlyLegalPage && <LocaleSwitcher />}
        {location.pathname !== '/consent' && <ThemeToggle solo={isEnglishOnlyLegalPage} />}
        <RouteScrollReset />
        <div className="page__content" ref={contentRef}>
          <Suspense fallback={<div className="page__route-loading" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<HomeV2 />} />
            <Route path="/de" element={<HomeV2 />} />
            <Route path="/old-home" element={<Navigate to="/" replace />} />
            <Route path="/de/old-home" element={<Navigate to="/de" replace />} />
            <Route path="/v2" element={<Navigate to="/" replace />} />
            <Route path="/de/v2" element={<Navigate to="/de" replace />} />
            <Route path="/about" element={<About />} />
            <Route path="/de/about" element={<About />} />
            <Route path="/call-session" element={<CallSession />} />
            <Route path="/de/call-session" element={<CallSession />} />
            <Route path="/release-content-kit" element={<ReleaseContentKit />} />
            <Route path="/de/release-content-kit" element={<ReleaseContentKit />} />
            <Route path="/exhibition-gallery" element={<ExhibitionGalleryLanding />} />
            <Route path="/de/exhibition-gallery" element={<ExhibitionGalleryLanding />} />
            <Route path="/brand-agency" element={<BrandAgencyLanding />} />
            <Route path="/de/brand-agency" element={<BrandAgencyLanding />} />
            <Route path="/popups" element={<PopupsLanding />} />
            <Route path="/de/popups" element={<PopupsLanding />} />
            <Route path="/gallery-museum-documentation" element={<GalleryMuseumLanding />} />
            <Route path="/de/gallery-museum-documentation" element={<GalleryMuseumLanding />} />
            <Route path="/artist-musician-documentation" element={<ArtistMusicianLanding />} />
            <Route path="/de/artist-musician-documentation" element={<ArtistMusicianLanding />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/de/contact" element={<Contact />} />
            <Route path="/contact-success" element={<ContactSuccess />} />
            <Route path="/de/contact-success" element={<ContactSuccess />} />
            <Route path="/services" element={<Services />} />
            <Route path="/de/services" element={<Services />} />
            <Route path="/services/concerts-events" element={<ConcertsEvents />} />
            <Route path="/de/services/concerts-events" element={<ConcertsEvents />} />
            <Route path="/services/exhibition-gallery" element={<ExhibitionGallery />} />
            <Route path="/de/services/exhibition-gallery" element={<ExhibitionGallery />} />
            <Route path="/services/artist-sessions" element={<ArtistSessions />} />
            <Route path="/de/services/artist-sessions" element={<ArtistSessions />} />
            <Route path="/services/brand-agency" element={<BrandAgency />} />
            <Route path="/de/services/brand-agency" element={<BrandAgency />} />
            <Route path="/packages/collector-sales-kit" element={<PackagePage />} />
            <Route path="/de/packages/collector-sales-kit" element={<PackagePage />} />
            <Route path="/packages/funder-sponsor-report-pack" element={<PackagePage />} />
            <Route path="/de/packages/funder-sponsor-report-pack" element={<PackagePage />} />
            <Route path="/packages/case-study-awards-pack" element={<PackagePage />} />
            <Route path="/de/packages/case-study-awards-pack" element={<PackagePage />} />
            <Route path="/services/performance" element={<Navigate to="/services/concerts-events" replace />} />
            <Route path="/de/services/performance" element={<Navigate to="/de/services/concerts-events" replace />} />
            <Route path="/services/gallery-stories" element={<Navigate to="/services/exhibition-gallery" replace />} />
            <Route path="/de/services/gallery-stories" element={<Navigate to="/de/services/exhibition-gallery" replace />} />
            <Route path="/services/fashion-show" element={<Navigate to="/services/brand-agency" replace />} />
            <Route path="/de/services/fashion-show" element={<Navigate to="/de/services/brand-agency" replace />} />
            <Route path="/services/atmospheric-films" element={<Navigate to="/services/concerts-events" replace />} />
            <Route path="/de/services/atmospheric-films" element={<Navigate to="/de/services/concerts-events" replace />} />
            <Route path="/performance" element={<Navigate to="/services/concerts-events" replace />} />
            <Route path="/de/performance" element={<Navigate to="/de/services/concerts-events" replace />} />
            <Route path="/gallery-stories" element={<Navigate to="/services/exhibition-gallery" replace />} />
            <Route path="/de/gallery-stories" element={<Navigate to="/de/services/exhibition-gallery" replace />} />
            <Route path="/fashion-show" element={<Navigate to="/services/brand-agency" replace />} />
            <Route path="/de/fashion-show" element={<Navigate to="/de/services/brand-agency" replace />} />
            <Route path="/atmospheric" element={<Navigate to="/services/concerts-events" replace />} />
            <Route path="/de/atmospheric" element={<Navigate to="/de/services/concerts-events" replace />} />
            <Route path="/documentation" element={<Navigate to="/services/exhibition-gallery" replace />} />
            <Route path="/de/documentation" element={<Navigate to="/de/services/exhibition-gallery" replace />} />
            <Route path="/exhibitions" element={<Navigate to="/services/exhibition-gallery" replace />} />
            <Route path="/de/exhibitions" element={<Navigate to="/de/services/exhibition-gallery" replace />} />
            <Route path="/impressum" element={<Impressum />} />
            <Route path="/de/impressum" element={<Impressum />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/de/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/data-deletion" element={<DataDeletion />} />
            <Route path="/consent" element={<PhotoConsent />} />
            <Route path="/artist-sessions" element={<Navigate to="/services/artist-sessions" replace />} />
            <Route path="/de/artist-sessions" element={<Navigate to="/de/services/artist-sessions" replace />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/de/portfolio" element={<Portfolio />} />
            <Route path="/projects/:projectId" element={<ProjectDetail />} />
            <Route path="/de/projects/:projectId" element={<ProjectDetail />} />
            <Route path="/pricing-request/:plan" element={<PricingRequest />} />
            <Route path="/de/pricing-request/:plan" element={<PricingRequest />} />
            <Route path="/pricing-request/success" element={<PricingRequestSuccess />} />
            <Route path="/de/pricing-request/success" element={<PricingRequestSuccess />} />
            <Route path="/concerts-berlin" element={<ConcertsBerlin />} />
            <Route path="/de/concerts-berlin" element={<ConcertsBerlin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </div>
      </div>
    </ThemeProvider>
  )
}

export default App
