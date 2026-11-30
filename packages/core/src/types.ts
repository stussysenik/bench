import type { Shape } from './shape.ts';

export interface Source {
  id: string;
  type: string;
  name: string;
  meta: string;
  createdAt: string;
}

export interface Fragment {
  id: string;
  sourceId: string;
  body: string;
  region: string;
  ord: number;
}

export interface Card {
  id: string;
  shapeId: string;
  fields: Record<string, string>;
  rungs: string[];
  fragmentId: string | null;
  state: string;
  createdAt: string;
}

export interface Generation {
  id: string;
  shapeId: string;
  provider: string;
  status: string;
  produced: number;
  rejected: number;
  createdAt: string;
}

export interface NewCard {
  shapeId: string;
  fields: Record<string, string>;
  rungs: string[];
  fragmentId: string | null;
  state: string;
}

export interface NewGeneration {
  shapeId: string;
  provider: string;
  status: string;
  produced: number;
  rejected: number;
}

export interface Draft {
  fields: Record<string, string>;
  rungs: string[];
  fragmentId: string;
}

export interface GenerateInput {
  shape: Shape;
  items: Array<{ fragment: Fragment; source: Source }>;
}

export interface Provider {
  name: string;
  produce(input: GenerateInput): Draft[];
}

export interface Repo {
  getShape(id: string): Promise<Shape | null>;
  listFragments(sourceId?: string): Promise<Fragment[]>;
  getSource(id: string): Promise<Source | null>;
  insertCard(input: NewCard): Promise<Card>;
  insertGeneration(input: NewGeneration): Promise<Generation>;
}
