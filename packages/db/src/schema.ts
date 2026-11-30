import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const shapes = sqliteTable('shapes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  voice: text('voice').notNull(),
  fields: text('fields').notNull(),
  rungs: text('rungs').notNull(),
  maxRungs: integer('max_rungs').notNull()
});

export const sources = sqliteTable('sources', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  name: text('name').notNull(),
  meta: text('meta').notNull().default(''),
  createdAt: text('created_at').notNull()
});

export const fragments = sqliteTable('fragments', {
  id: text('id').primaryKey(),
  sourceId: text('source_id').notNull().references(() => sources.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  region: text('region').notNull().default(''),
  ord: integer('ord').notNull()
});

export const cards = sqliteTable('cards', {
  id: text('id').primaryKey(),
  shapeId: text('shape_id').notNull().references(() => shapes.id),
  fields: text('fields').notNull(),
  rungs: text('rungs').notNull(),
  fragmentId: text('fragment_id').references(() => fragments.id),
  state: text('state').notNull().default('draft'),
  createdAt: text('created_at').notNull()
});

export const generations = sqliteTable('generations', {
  id: text('id').primaryKey(),
  shapeId: text('shape_id').notNull().references(() => shapes.id),
  provider: text('provider').notNull(),
  status: text('status').notNull(),
  produced: integer('produced').notNull(),
  rejected: integer('rejected').notNull(),
  createdAt: text('created_at').notNull()
});
