import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Posts are plain Markdown in /posts, written by hand or through the /admin
// editor (Sveltia CMS commits straight to that folder).
const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    // "Also on middleplace.app": the post is copied there under /notes and that
    // copy is the canonical one (see middleplace.json.ts).
    middleplace: z.boolean().default(false),
  }),
});

export const collections = { posts };
