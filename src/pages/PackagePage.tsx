import { useLocation } from 'react-router-dom'
import { resolveImagePath } from '../utils/resolveImagePath'
import servicePreviewImages from '../data/servicePreviewImages.json'
import WorkPageLayout from './WorkPageLayout'
import { useLocale, useTranslation } from '../i18n/LocaleProvider'
import { SEOMeta } from '../components/SEOMeta'

export type PackageSlug =
  | 'collector-sales-kit'
  | 'funder-sponsor-report-pack'
  | 'case-study-awards-pack'

function resolvePackageSlug(pathname: string): PackageSlug {
  if (pathname.endsWith('/funder-sponsor-report-pack')) return 'funder-sponsor-report-pack'
  if (pathname.endsWith('/case-study-awards-pack')) return 'case-study-awards-pack'
  return 'collector-sales-kit'
}

type PackageVisualConfig = {
  heroImage: string
  galleryImage: string
  idealForImage: string
  contactService: string
  metaKey: 'collectorSalesKit' | 'funderSponsorReportPack' | 'caseStudyAwardsPack'
  serviceSlug: string
}

const packageConfigs: Record<PackageSlug, PackageVisualConfig> = {
  'collector-sales-kit': {
    heroImage: resolveImagePath(servicePreviewImages['exhibition-gallery']),
    galleryImage: resolveImagePath('/src/assets/images/services/1_exhibition_doc/_incoming/gallery/gallery_02.webp'),
    idealForImage: resolveImagePath('/src/assets/images/services/1_exhibition_doc/_incoming/gallery/cyrus_riffs_An_artist_standing_inside_a_contemporary_art_gall_798e7cc7-ede5-44a9-a92e-5d0bf2ec3c30_1.webp'),
    contactService: 'exhibition-gallery',
    metaKey: 'collectorSalesKit',
    serviceSlug: 'exhibition-gallery',
  },
  'funder-sponsor-report-pack': {
    heroImage: resolveImagePath('/src/assets/images/services/1_exhibition_doc/1_ED_055.webp'),
    galleryImage: resolveImagePath('/src/assets/images/services/1_exhibition_doc/_incoming/gallery/gallery_02.webp'),
    idealForImage: resolveImagePath('/src/assets/images/services/1_exhibition_doc/_incoming/gallery/cyrus_riffs_An_artist_standing_inside_a_contemporary_art_gall_798e7cc7-ede5-44a9-a92e-5d0bf2ec3c30_1.webp'),
    contactService: 'exhibition-gallery',
    metaKey: 'funderSponsorReportPack',
    serviceSlug: 'exhibition-gallery',
  },
  'case-study-awards-pack': {
    heroImage: resolveImagePath(servicePreviewImages['brand-agency']),
    galleryImage: resolveImagePath('/src/assets/images/services/6_brand_agency/6_BA_gallery.webp'),
    idealForImage: resolveImagePath('/src/assets/images/services/6_brand_agency/6_BA_idealFor.webp'),
    contactService: 'brand-agency',
    metaKey: 'caseStudyAwardsPack',
    serviceSlug: 'brand-agency',
  },
}

type PackagePageCopy = {
  title: string
  heroCopy: string
  detail: string
  socialProof: string
  ctaText: string
  footerCtaLabel: string
  galleryTitle: string
  galleryCopy: string
  gallery: Array<{ title: string; subtitle: string }>
  extraGalleryCopy: string
  extraGallery: Array<{ title: string; subtitle: string }>
  pricing: { title?: string; body: string; cta: string }
}

function PackagePage() {
  const { pathname } = useLocation()
  const packageSlug = resolvePackageSlug(pathname)
  const { locale } = useLocale()
  const { t, tm } = useTranslation()
  const config = packageConfigs[packageSlug]
  const page = tm<PackagePageCopy>(`services.packages.${packageSlug}`)
  const contactHref = `/contact?service=${config.contactService}&package=${packageSlug}`

  return (
    <>
      <SEOMeta
        title={t(`common.meta.packages.${config.metaKey}.title`)}
        description={t(`common.meta.packages.${config.metaKey}.description`)}
        ogTitle={t(`common.meta.packages.${config.metaKey}.title`)}
        ogDescription={t(`common.meta.packages.${config.metaKey}.description`)}
        canonical={`https://expose-u.com/packages/${packageSlug}`}
        lang={locale}
      />
      <WorkPageLayout
        title={page.title}
        heroCopy={page.heroCopy}
        detail={page.detail}
        socialProof={page.socialProof}
        heroImage={config.heroImage}
        galleryTitle={page.galleryTitle}
        galleryCopy={page.galleryCopy}
        gallery={page.gallery}
        galleryImage={config.galleryImage}
        extraGalleryTitle={t('services.shared.idealFor')}
        extraGalleryCopy={page.extraGalleryCopy}
        extraGallery={page.extraGallery}
        extraGalleryImage={config.idealForImage}
        ctaText={page.ctaText}
        ctaHref={contactHref}
        ctaLabel={page.footerCtaLabel}
        editorialPricingTitle={page.pricing.title}
        editorialPricingBody={page.pricing.body}
        editorialPricingCta={page.pricing.cta}
        editorialPricingCtaHref={contactHref}
        serviceSlug={config.serviceSlug}
      />
    </>
  )
}

export default PackagePage
