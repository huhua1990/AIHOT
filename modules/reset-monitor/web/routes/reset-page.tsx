import { useLoaderData } from "react-router";
import type { MetaDescriptor } from "react-router";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import type { Screen } from "@aihot/web/components/shell/screens";
import { cachedPage, loadOr404, pagePathname } from "@aihot/web/lib/api.server";
import { apiIn, L, localeOf, pagePath, translator, useLocale, useT } from "@aihot/web/lib/i18n";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { SITE } from "@aihot/site";
import { productByPagePath, RESET_PRODUCTS, type ResetPageResponse } from "../../contracts.ts";
import { HealthFooter } from "../components/HealthFooter.tsx";
import { HeroStatus } from "../components/HeroStatus.tsx";
import { ProductTabs } from "../components/ProductTabs.tsx";
import { ResetCalendar } from "../components/ResetCalendar.tsx";
import { RulesAccordion } from "../components/RulesAccordion.tsx";
import { StatsStrip } from "../components/StatsStrip.tsx";

export const handle: Screen = { tab: "me", name: L("重置监控", "Reset Monitor") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

function resolveProduct(pathname: string) {
  return productByPagePath(pagePath(pathname)) ?? RESET_PRODUCTS[0];
}

export async function loader({ request }: { request: Request }) {
  const pathname = pagePathname(request);
  const locale = localeOf(pathname);
  const product = resolveProduct(pathname);
  const page = await loadOr404<ResetPageResponse>(apiIn(`/${product.pagePath}`, locale), { signal: request.signal });
  return cachedPage(60, { page });
}

export function meta({ location }: { location: { pathname: string } }): MetaDescriptor[] {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  const product = resolveProduct(location.pathname);
  return pageMeta({
    locale,
    title: t(product.seoTitle, product.seoTitleEn),
    description: t(product.seoDescription, product.seoDescriptionEn),
    path: `/${product.pagePath}`,
    markdown: `/${product.pagePath}.md`,
    jsonLd: breadcrumbLd(
      [
        { name: SITE.name, path: "/" },
        { name: L(`${product.name} 重置监控`, `${product.nameEn} Reset Monitor`), path: `/${product.pagePath}` },
      ],
      locale,
    ),
  });
}

export default function ResetMonitorPage() {
  const { page } = useLoaderData<typeof loader>();
  const t = useT();
  const locale = useLocale();
  const product = page.product;

  return (
    <div className="mx-auto max-w-[var(--page-max-wide)] space-y-5 pb-12 pt-5 lg:pt-0">
      <PhoneBar back={{ to: "/more", label: L("我的", "Me") }} title={t("重置监控", "Reset Monitor")} />

      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 data-page-title="" className="text-ui-heading-lg font-semibold tracking-[-0.02em] text-ink">
              {t("重置监控", "Reset Monitor")}
            </h1>
            <p className="max-w-3xl text-ui-body-sm text-ink-3">
              {locale === "en" ? product.subtitleEn : product.subtitle}
            </p>
          </div>
          <span className="rounded-full border border-line bg-surface px-3 py-1 text-ui-caption font-medium text-ink-3">
            {t("全部为北京时间 · GMT+8", "All times in GMT+8")}
          </span>
        </div>

        <ProductTabs active={product.key} />
      </header>

      <HeroStatus page={page} />
      <StatsStrip stats={page.stats90d} />
      <ResetCalendar page={page} />
      <RulesAccordion product={product} />
      <HealthFooter monitor={page.monitor} />
    </div>
  );
}
