import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@aihot/web/components/icons";
import { L, useLocale, useT } from "@aihot/web/lib/i18n";
import type { CalendarDayView, ResetDayResponse, ResetEventView, ResetPageResponse } from "../../contracts.ts";
import { DayDetailPanel } from "./DayDetailPanel.tsx";

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function monthDaysGrid(ym: string): Array<string | null> {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y!, m! - 1, 1));
  const daysInMonth = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  const mondayFirstOffset = (first.getUTCDay() + 6) % 7;
  const cells: Array<string | null> = [];
  for (let i = 0; i < mondayFirstOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${ym}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function formatMonthHeading(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return L(`${y} 年 ${m} 月`, `${names[m! - 1]!} ${y}`);
}

function addCalendarDays(date: string, delta: number): string {
  const ms = Date.parse(`${date}T00:00:00Z`) + delta * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

const WEEK_HEADERS = [
  L("一", "Mon"),
  L("二", "Tue"),
  L("三", "Wed"),
  L("四", "Thu"),
  L("五", "Fri"),
  L("六", "Sat"),
  L("日", "Sun"),
];

export function ResetCalendar({ page }: { page: ResetPageResponse }) {
  const t = useT();
  const locale = useLocale();
  const todayMonth = page.today.slice(0, 7);

  const [month, setMonth] = useState(todayMonth);
  const [selectedDate, setSelectedDate] = useState(page.today);
  const [dayCache, setDayCache] = useState<Record<string, ResetDayResponse>>({});
  const [loadingDate, setLoadingDate] = useState<string | null>(null);
  const [errorDate, setErrorDate] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setMonth(page.today.slice(0, 7));
    setSelectedDate(page.today);
    setDayCache({});
    setLoadingDate(null);
    setErrorDate(null);
  }, [page.product.key, page.today]);

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarDayView>();
    for (const day of page.calendarDays) map.set(day.date, day);
    return map;
  }, [page.calendarDays]);

  const selectDate = useCallback((date: string) => {
    setSelectedDate(date);
    const ym = date.slice(0, 7);
    if (ym <= todayMonth) setMonth(ym);

    if (dayCache[date] || page.empty) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoadingDate(date);
    setErrorDate(null);

    fetch(`/api/site/${page.product.pagePath}/days/${date}`, { signal: ctrl.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<ResetDayResponse>;
      })
      .then((data) => {
        setDayCache((prev) => ({ ...prev, [date]: data }));
        setLoadingDate((curr) => (curr === date ? null : curr));
      })
      .catch((err: unknown) => {
        if ((err as { name?: string }).name === "AbortError") return;
        setLoadingDate((curr) => (curr === date ? null : curr));
        setErrorDate(date);
      });
  }, [dayCache, page.empty, page.product.pagePath, todayMonth]);

  const gridCells = useMemo(() => monthDaysGrid(month), [month]);

  const monthSummary = useMemo(() => {
    let quota = 0;
    let card = 0;
    let estimated = 0;
    for (const day of page.calendarDays) {
      if (!day.date.startsWith(month)) continue;
      for (const b of day.badges) {
        if (b.kind === "quota_reset") quota += 1;
        else if (b.kind === "reset_card") card += 1;
        else estimated += 1;
      }
    }
    const parts: string[] = [];
    if (quota > 0) parts.push(t(`额度重置 ${quota} 次`, `${quota} quota reset`));
    if (card > 0) parts.push(t(`发重置卡 ${card} 次`, `${card} reset card`));
    if (estimated > 0) parts.push(t(`推算 ${estimated} 次`, `${estimated} estimated`));
    return parts.length > 0 ? parts.join(" · ") : t("本月暂无记录", "No records this month");
  }, [month, page.calendarDays, t]);

  const onGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowLeft" ? -1
      : e.key === "ArrowRight" ? 1
      : e.key === "ArrowUp" ? -7
      : e.key === "ArrowDown" ? 7
      : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = addCalendarDays(selectedDate, step);
    if (next.slice(0, 7) <= todayMonth) selectDate(next);
  };

  const activeDay = dayCache[selectedDate];
  const fallbackEvents = useMemo(() => {
    if (activeDay) return activeDay.events;
    const list: ResetEventView[] = [];
    for (const ev of [...page.pendingEvents, ...(page.latestEvent ? [page.latestEvent] : [])]) {
      if (ev.date === selectedDate && !list.some((x) => x.id === ev.id)) list.push(ev);
    }
    return list;
  }, [activeDay, page.latestEvent, page.pendingEvents, selectedDate]);

  return (
    <section aria-label={t("重置日历", "Reset Calendar")} className="card overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)]">
        <div className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-ui-heading-sm font-semibold text-ink">{t("重置日历", "Reset Calendar")}</h2>
              <p className="mt-0.5 text-ui-caption text-ink-4">
                {t("本月 ", "This month: ")}
                <span className="text-ink-3">{monthSummary}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(month !== todayMonth || selectedDate !== page.today) && (
                <button
                  type="button"
                  onClick={() => selectDate(page.today)}
                  className="h-8 rounded-full border border-line bg-surface px-3 text-ui-caption font-medium text-ink-2 transition-colors hover:border-ink-4 hover:text-ink touch:h-11"
                >
                  {t("今天", "Today")}
                </button>
              )}
              {page.mostRecentDate && page.mostRecentDate !== selectedDate && (
                <button
                  type="button"
                  onClick={() => selectDate(page.mostRecentDate!)}
                  className="h-8 rounded-full border border-line bg-surface px-3 text-ui-caption font-medium text-accent transition-colors hover:border-accent touch:h-11"
                >
                  {t("最近记录", "Latest")}
                </button>
              )}
              <div className="inline-flex items-center gap-1 rounded-full border border-line bg-bg-sunk p-0.5">
                <button
                  type="button"
                  aria-label={t("上个月", "Previous month")}
                  onClick={() => setMonth((m) => shiftMonth(m, -1))}
                  className="inline-flex size-7 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface hover:text-ink touch:size-10"
                >
                  <IconChevronLeft size={15} />
                </button>
                <span className="min-w-[96px] text-center text-ui-caption font-semibold text-ink">
                  {t(formatMonthHeading(month))}
                </span>
                <button
                  type="button"
                  aria-label={t("下个月", "Next month")}
                  disabled={month >= todayMonth}
                  onClick={() => setMonth((m) => (m < todayMonth ? shiftMonth(m, 1) : m))}
                  className="inline-flex size-7 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface hover:text-ink disabled:opacity-35 touch:size-10"
                >
                  <IconChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-ui-caption font-medium text-ink-4">
            {WEEK_HEADERS.map((w, i) => (
              <div key={i} className="py-1">{t(w)}</div>
            ))}
          </div>

          <div
            role="grid"
            aria-label={t(formatMonthHeading(month))}
            tabIndex={0}
            onKeyDown={onGridKeyDown}
            className="mt-1 grid grid-cols-7 gap-1.5 outline-none"
          >
            {gridCells.map((date, idx) => {
              if (!date) return <div key={`empty-${idx}`} className="min-h-[60px]" />;
              const info = byDate.get(date);
              const isSelected = date === selectedDate;
              const isToday = date === page.today;
              const dayNum = Number(date.slice(8, 10));

              return (
                <button
                  key={date}
                  type="button"
                  role="gridcell"
                  aria-selected={isSelected}
                  onClick={() => selectDate(date)}
                  className={`flex min-h-[60px] flex-col items-start justify-between rounded-tile border p-1.5 text-left transition-colors ${
                    isSelected
                      ? "border-accent bg-accent-softer"
                      : "border-line-soft bg-surface hover:border-line-strong hover:bg-bg-sunk"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className={`num text-ui-caption font-semibold ${isSelected ? "text-accent" : isToday ? "text-ink" : "text-ink-2"}`}>
                      {dayNum}
                    </span>
                    {isToday && <span className="size-1.5 rounded-full bg-accent" title={t("今天", "Today")} />}
                  </div>

                  {info && info.badges.length > 0 && (
                    <div className="mt-1 flex w-full flex-col gap-0.5">
                      {info.badges.slice(0, 2).map((badge, bi) => {
                        const tone = badge.kind === "quota_reset"
                          ? "bg-ok-soft text-ok-ink"
                          : badge.kind === "reset_card"
                            ? "bg-accent-soft text-accent"
                            : "bg-amber-soft text-amber-ink";
                        return (
                          <span
                            key={`${badge.kind}-${bi}`}
                            className={`truncate rounded-mark px-1 py-0.5 text-ui-micro-8 font-medium leading-tight ${tone}`}
                          >
                            {locale === "en" ? badge.labelEn : badge.labelZh}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-3 text-ui-caption text-ink-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-ok" aria-hidden="true" />
                <span>{t("额度重置", "Quota Reset")}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
                <span>{t("发重置卡", "Reset Card")}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber" aria-hidden="true" />
                <span>{t("已预告或推算，到账未核实", "Estimated / unverified")}</span>
              </span>
            </div>
            <span>{t("方向键可切换日期", "Use arrow keys to navigate")}</span>
          </div>
        </div>

        <DayDetailPanel
          selectedDate={selectedDate}
          today={page.today}
          events={fallbackEvents}
          latestActivity={activeDay?.latestActivity ?? page.latestActivity}
          loading={loadingDate === selectedDate}
          error={errorDate === selectedDate}
        />
      </div>
    </section>
  );
}
