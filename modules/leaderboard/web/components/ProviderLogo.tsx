const DARK_PROVIDERS = new Set(["Moonshot AI", "xAI", "OpenAI"]);

const MONOGRAMS: Readonly<Record<string, string>> = {
  Anthropic: "A\\",
  OpenAI: "OA",
  Google: "G",
  "Moonshot AI": "K",
  Alibaba: "Q",
  Meta: "M",
  MiniMax: "MM",
  DeepSeek: "DS",
  "Z.ai": "Z",
  Tencent: "H",
  xAI: "X",
  Amazon: "az",
  "Thinking Machines Lab": "TM",
  Xiaomi: "mi",
  StepFun: "S",
  Reflection: "R",
  Baidu: "B",
  InclusionAI: "IN",
  "Mistral AI": "Mi",
};

export function ProviderLogo({ provider }: { provider: string }) {
  const dark = DARK_PROVIDERS.has(provider);
  const label = MONOGRAMS[provider] ?? provider.slice(0, 2).toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-tile border text-ui-caption font-bold tracking-tight ${
        dark
          ? "border-ink bg-ink text-bg dark:border-line-strong dark:bg-raised dark:text-ink"
          : "border-line bg-surface text-ink-2"
      }`}
    >
      {label}
    </span>
  );
}
