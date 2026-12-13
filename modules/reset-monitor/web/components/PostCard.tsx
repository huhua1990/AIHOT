import { useState } from "react";
import { IconChevronDown, IconExternal } from "@aihot/web/components/icons";
import { Badge } from "@aihot/web/components/ui/Badge";
import { monthDayTime, sourceInitial } from "@aihot/web/lib/format";
import { useLocale, useT, zh } from "@aihot/web/lib/i18n";
import type { ResetPostView } from "../../contracts.ts";

export function PostCard({ post, compact = false }: { post: ResetPostView; compact?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const [showOtherLang, setShowOtherLang] = useState(false);

  const primaryText = locale === "en" ? post.textEn : post.textZh;
  const secondaryText = locale === "en" ? post.textZh : post.textEn;
  const hasSecondary = Boolean(secondaryText && secondaryText !== primaryText);
  const stageText = locale === "en" ? post.stageEn : post.stage;
  const isConfirmedStage = post.stage === zh("确认完成") || post.stage === zh("确认发卡");

  return (
    <article className={`rounded-card border border-line bg-surface ${compact ? "p-3.5" : "p-4"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-ui-label font-semibold text-accent"
          >
            {sourceInitial(post.author)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-ui-label font-semibold text-ink">@{post.author}</span>
              <Badge tone={isConfirmedStage ? "ok" : "amber"}>{stageText}</Badge>
            </div>
            <div className="num text-ui-caption text-ink-4">{monthDayTime(post.publishedAt, locale)}</div>
          </div>
        </div>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-ui-caption font-medium text-accent transition-colors hover:bg-accent-soft hover:text-accent-ink touch:h-11"
        >
          <span>{t("在 X 查看", "View on X")}</span>
          <IconExternal size={13} />
        </a>
      </div>

      <p className="mt-3 whitespace-pre-line text-ui-body-sm leading-relaxed text-ink-2">{primaryText}</p>

      {hasSecondary && (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => setShowOtherLang((v) => !v)}
            aria-expanded={showOtherLang}
            className="inline-flex items-center gap-1 rounded-full border border-line-soft bg-bg-sunk px-2.5 py-1 text-ui-caption font-medium text-ink-3 transition-colors hover:border-line-strong hover:text-ink touch:h-11"
          >
            <span>{locale === "en" ? t("中文译文", "Chinese translation") : t("英文原文", "Original English")}</span>
            <IconChevronDown size={13} className={`transition-transform ${showOtherLang ? "rotate-180" : ""}`} />
          </button>
          {showOtherLang && (
            <p className="mt-2 whitespace-pre-line rounded-control border border-line-soft bg-bg-sunk p-3 text-ui-label leading-relaxed text-ink-3 anim-fade-in">
              {secondaryText}
            </p>
          )}
        </div>
      )}

      {post.context.length > 0 && (
        <div className="mt-3 space-y-2">
          {post.context.map((ctx) => (
            <div key={ctx.id} className="rounded-control border border-line-soft bg-bg-sunk p-3">
              <div className="flex items-center justify-between gap-2 text-ui-caption text-ink-4">
                <span className="font-medium text-ink-3">
                  {ctx.relation === "quote" ? t("引用原帖", "Quoted") : t("上下文", "Context")} · @{ctx.author}
                </span>
                <a
                  href={ctx.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:text-accent-ink"
                >
                  <span>{t("原帖", "Post")}</span>
                  <IconExternal size={12} />
                </a>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-ui-label leading-relaxed text-ink-3">
                {locale === "en" ? ctx.textEn : ctx.textZh}
              </p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
