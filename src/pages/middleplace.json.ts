// /middleplace.json: the posts flagged "Also on middleplace.app", for that
// site's build to turn into its Notes pages. Unflagged posts never appear here.
// After each production deploy, .github/workflows/middleplace-notes.yml asks
// middleplace.app to rebuild from this feed.
import type { APIContext } from 'astro';
import { getPosts, isoDate, postUrl } from '../components/blog/posts';

export async function GET(context: APIContext) {
  const posts = (await getPosts()).filter((post) => post.data.middleplace);
  const feed = {
    version: 1,
    posts: posts.map((post) => ({
      slug: post.id,
      title: post.data.title.trim(),
      description: post.data.description.trim(),
      date: isoDate(post.data.date),
      url: new URL(postUrl(post), context.site).href,
      html: post.rendered?.html ?? '',
    })),
  };
  return new Response(JSON.stringify(feed, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
