import { useReadingLinks } from "../modules/welcome/reading-links";
import type { Route } from "./+types/blog-index";
import { BlogStoryList } from "../modules/blog/BlogLinks";
import { listPublicBlogPosts } from "../modules/blog/blog-repository.server";
import { cloudflareContext } from "../shared/cloudflare-context";
import "../modules/blog/blog.css";

const pageSize = 12;
export const headers = () => ({ "Cache-Control": "no-store" });
export const meta = () => [{ title: "Blog｜CMI Community" }, { name: "description", content: "来自 CMI Community 的活动回顾和社区文章。" }];

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const requested = Number(new URL(request.url).searchParams.get("page") ?? 1);
  const page = Number.isSafeInteger(requested) && requested > 0 && requested <= 10_000 ? requested : 1;
  const posts = await listPublicBlogPosts(env.DB, pageSize + 1, pageSize * (page - 1));
  return { page, hasNext: posts.length > pageSize, posts: posts.slice(0, pageSize) };
}

export default function BlogIndex({ loaderData: { posts, page, hasNext } }: Route.ComponentProps) {
  const { en, link } = useReadingLinks();
  return <main className="blog-shell">
    <nav className="reading-nav" aria-label={en ? "Blog navigation" : "博客导航"}>
      <strong>{en ? "All articles" : "全部文章"}</strong>
      <a href={link("/series")}>{en ? "Browse by series" : "按系列浏览"} →</a>
    </nav>
    <header className="blog-index-intro">
      <h1>Blog</h1>
      <p>{en ? "Event recaps and stories from CMI Community." : "来自 CMI Community 的活动回顾与社区文章。"}</p>
    </header>
    {posts.length ? <BlogStoryList posts={posts} en={en} /> : <p className="blog-empty">{en ? "No articles on this page yet." : page === 1 ? "博客文章发布后会在这里显示。" : "这一页没有文章。"}</p>}
    {(page > 1 || hasNext) && <nav className="blog-pages" aria-label="文章分页">
      {page > 1 && <a href={link(page === 2 ? "/blog" : "/blog?page=" + (page - 1))}>← {en ? "Previous" : "上一页"}</a>}
      {hasNext && <a href={link("/blog?page=" + (page + 1))}>{en ? "Next" : "下一页"} →</a>}
    </nav>}
  </main>;
}
