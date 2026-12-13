import { z } from "zod";

const nullableText = z.string().nullish().transform((v) => v ?? "");

const contextPostSchema = z.object({
  id: z.string(),
  author: z.string(),
  relation: z.string(),
  text: nullableText,
  originalText: nullableText,
  url: z.string(),
}).passthrough();

const resetPostSchema = z.object({
  id: z.string(),
  author: z.string(),
  publishedAt: z.string(),
  stage: z.string(),
  text: nullableText,
  originalText: nullableText,
  fullText: z.string().nullish(),
  fullOriginalText: z.string().nullish(),
  context: z.array(contextPostSchema).optional(),
  url: z.string(),
}).passthrough();

const presentationSchema = z.object({
  status: z.string(),
  scopeKnown: z.boolean().optional(),
  scopeLabel: z.string().nullable().optional(),
  kindExplicit: z.boolean().optional(),
  timeInferred: z.boolean().optional(),
  audienceZh: z.string().nullable().optional(),
  productsZh: z.string().nullable().optional(),
}).passthrough();

const windowSchema = z.object({
  precision: z.string().optional(),
  from: z.string(),
  through: z.string(),
  basis: z.string().optional(),
  label: z.string(),
  reason: z.string().optional(),
}).passthrough();

const resetEventSchema = z.object({
  id: z.string(),
  type: z.string(),
  label: z.string(),
  displayLabel: z.string(),
  presentation: presentationSchema.optional(),
  estimate: windowSchema.nullish(),
  status: z.string(),
  title: z.string(),
  scope: z.string().default(""),
  createdAt: z.string(),
  updatedAt: z.string(),
  confirmedAt: z.string().nullable(),
  occurredOn: z.string().nullable(),
  confirmationBasis: z.string().nullable(),
  schedule: windowSchema.nullish(),
  posts: z.array(resetPostSchema).default([]),
  url: z.string(),
}).passthrough();

const resetActivitySchema = z.object({
  id: z.string(),
  author: z.string(),
  publishedAt: z.string(),
  eventIds: z.array(z.string()).default([]),
  kind: z.string(),
  text: nullableText,
  originalText: nullableText,
  context: z.array(contextPostSchema).optional(),
  statusChanged: z.boolean().default(false),
  action: z.string().nullable().default(null),
  url: z.string(),
}).passthrough();

const monitorInfoSchema = z.object({
  status: z.string(),
  lastAttemptAt: z.string().nullable(),
  lastCollectedAt: z.string().nullable(),
  lastVerifiedAt: z.string().nullable(),
  heldWindowCount: z.number().optional(),
  pendingCount: z.number().optional(),
  reviewCount: z.number().optional(),
}).passthrough();

export const upstreamResetPayloadSchema = z.object({
  schemaVersion: z.number(),
  timezone: z.string(),
  today: z.string(),
  checkedAt: z.string(),
  historyFrom: z.string(),
  count: z.number(),
  events: z.array(resetEventSchema),
  activities: z.array(resetActivitySchema).default([]),
  monitor: monitorInfoSchema,
  outage: z.unknown().nullable().optional(),
}).passthrough();
