import { PillTabs } from "@aihot/web/components/ui/Tabs";
import { useLocale, useT } from "@aihot/web/lib/i18n";
import { RESET_PRODUCTS, type ResetProductKey } from "../../contracts.ts";

export function ProductTabs({ active }: { active: ResetProductKey }) {
  const t = useT();
  const locale = useLocale();
  return (
    <PillTabs
      layoutId="reset-monitor-product-tabs"
      label={t("产品", "Products")}
      size="sm"
      items={RESET_PRODUCTS.map((p) => ({
        key: p.key,
        label: locale === "en" ? p.nameEn : p.name,
        to: `/${p.pagePath}`,
        prefetchOnPress: true,
        resetScroll: true,
      }))}
      active={active}
    />
  );
}
