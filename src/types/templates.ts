export const TEMPLATE_CATEGORIES = [
  'Web Design',
  'Landing Pages',
  'UI Components',
  'Animations',
  'JavaScript Projects',
  'Games',
  'Tools',
  'Portfolio Websites',
  'React Projects',
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export type PublishedProjectStatus = 'draft' | 'published';

export interface PublishedProject {
  id: string;
  title: string;
  slug: string;
  description: string;
  fullDescription: string;
  category: string;
  technologies: string[];
  tags: string[];
  thumbnailUrl: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
  demoUrl: string;
  status: PublishedProjectStatus;
  featured: boolean;
  authorName: string;
  viewsCount: number;
  copiesCount: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface PublishedProjectSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  technologies: string[];
  tags: string[];
  thumbnailUrl: string;
  demoUrl: string;
  status: PublishedProjectStatus;
  featured: boolean;
  authorName: string;
  viewsCount: number;
  copiesCount: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  hasHtml: boolean;
  hasCss: boolean;
  hasJs: boolean;
}

export interface PublishedProjectInput {
  title: string;
  slug: string;
  description: string;
  fullDescription: string;
  category: string;
  technologies: string[];
  tags: string[];
  thumbnailUrl: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
  demoUrl: string;
  status: PublishedProjectStatus;
  featured: boolean;
  authorName?: string;
}

export function slugifyProjectTitle(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 2 && slug.length <= 120;
}

export interface ProjectQueryOptions {
  q?: string;
  category?: string;
  technology?: string;
  status?: 'all' | 'draft' | 'published';
  sort?: 'latest' | 'oldest' | 'popular';
  page?: number;
  limit?: number;
}

export interface ProjectQueryResult {
  items: PublishedProjectSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  categories: string[];
  technologies: string[];
  hasPopularityData: boolean;
}

