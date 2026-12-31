import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  numeric,
  timestamp,
  date,
  jsonb,
  customType,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const roleEnum = pgEnum("role", ["stylist", "client"]);
export const clientStatusEnum = pgEnum("client_status", ["requested", "accepted", "declined"]);
export const planStatusEnum = pgEnum("plan_status", ["draft", "published", "superseded", "approved"]);
export const actorEnum = pgEnum("actor", ["claude", "stylist", "client"]);
export const decisionEnum = pgEnum("decision", ["pending", "approved", "rejected"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  role: roleEnum("role").notNull(),
  ...timestamps,
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha-256 of the cookie token
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const stylists = pgTable("stylists", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  city: text("city").notNull(),
  specialities: text("specialities").array().notNull().default([]),
  priceMin: integer("price_min").notNull(),
  priceMax: integer("price_max").notNull(),
  rating: numeric("rating", { precision: 2, scale: 1 }).notNull().default("0.0"),
  weddingsDone: integer("weddings_done").notNull().default(0),
  bio: text("bio").notNull().default(""),
  mcpKeyHash: text("mcp_key_hash").notNull().unique(),
  mcpKeyCreatedAt: timestamp("mcp_key_created_at", { withTimezone: true }),
  ...timestamps,
});

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    stylistId: uuid("stylist_id")
      .notNull()
      .references(() => stylists.id, { onDelete: "cascade" }),
    status: clientStatusEnum("status").notNull().default("requested"),
    heightCm: integer("height_cm"),
    chestIn: integer("chest_in"),
    waistIn: integer("waist_in"),
    fitPreference: text("fit_preference").notNull().default(""),
    coloursLike: text("colours_like").array().notNull().default([]),
    coloursAvoid: text("colours_avoid").array().notNull().default([]),
    styleNote: text("style_note").notNull().default(""),
    totalBudget: integer("total_budget").notNull(),
    ...timestamps,
  },
  (t) => [index("clients_stylist_idx").on(t.stylistId), index("clients_user_idx").on(t.userId)],
);

export const functions = pgTable(
  "functions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    eventDate: date("event_date"),
    budget: integer("budget").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("functions_client_idx").on(t.clientId)],
);

export const plans = pgTable(
  "plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    status: planStatusEnum("status").notNull().default("draft"),
    createdBy: actorEnum("created_by").notNull(),
    summary: text("summary").notNull().default(""),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("plans_client_version_uq").on(t.clientId, t.version)],
);

export const looks = pgTable(
  "looks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    functionId: uuid("function_id")
      .notNull()
      .references(() => functions.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    colours: text("colours").array().notNull().default([]),
    fabric: text("fabric").notNull().default(""),
    stylingNote: text("styling_note").notNull().default(""),
    photoId: uuid("photo_id"),
    clientDecision: decisionEnum("client_decision").notNull().default("pending"),
    clientComment: text("client_comment"),
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("looks_plan_idx").on(t.planId)],
);

export const lookItems = pgTable(
  "look_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lookId: uuid("look_id")
      .notNull()
      .references(() => looks.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    price: integer("price").notNull(),
    colour: text("colour"),
    notes: text("notes"),
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("look_items_look_idx").on(t.lookId)],
);

// Photos are stored in Postgres so the app needs no extra storage service.
export const photos = pgTable("photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerStylistId: uuid("owner_stylist_id")
    .notNull()
    .references(() => stylists.id, { onDelete: "cascade" }),
  contentType: text("content_type").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    actor: actorEnum("actor").notNull(),
    action: text("action").notNull(),
    detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_plan_idx").on(t.planId)],
);

export type User = typeof users.$inferSelect;
export type Stylist = typeof stylists.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type WeddingFunction = typeof functions.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Look = typeof looks.$inferSelect;
export type LookItem = typeof lookItems.$inferSelect;
export type Actor = (typeof actorEnum.enumValues)[number];
