export interface GuideMeta {
  slug: string;
  title: string;
  description: string;
  h1: string;
  publishedAt: string; // ISO date
  updatedAt: string;   // ISO date
  category: string;
  readingMinutes: number;
  keywords: string[];
}