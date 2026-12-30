import { useEffect, useRef } from "react";
import { observePublicPage } from "./modules/welcome/public-counts";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";
import type { Route } from "./+types/root";
import "./app.css";
import "./modules/welcome/navigation.css";
import { Navigation } from "./modules/welcome/Navigation";

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname, search } = useLocation();
  const localized = pathname === "/" || pathname === "/contact" || pathname.startsWith("/programs/");
  const lang = new URLSearchParams(search).get("lang");
  const chinese = lang === "zh";
  const reading = /^\/(blog|b|series|tools|map|search|versions|new-year)(\/|$)/.test(pathname);
  const language = localized ? chinese ? "zh-CN" : "en" : pathname.startsWith("/en/") || ((reading || /^\/(cooperation|archive|events|privacy)\b/.test(pathname)) && lang === "en")
    ? "en"
    : pathname.startsWith("/th/")
      ? "th"
      : "zh-CN";
  return (
    <html lang={language}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#efefe9" />
        <Meta />
        {!localized && !reading && <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,ital,wght@6..96,0,400;6..96,0,600;6..96,1,400&family=DM+Mono:wght@300;400;500&family=Noto+Sans+SC:wght@300;400;500;600;700&family=Noto+Serif+SC:wght@400;500;600&display=swap" />}
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const { pathname, search } = useLocation();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const internal = previous.current !== null;
    previous.current = pathname;
    return observePublicPage(false, internal);
  }, [pathname, search]);
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const title = notFound ? "这里还没有内容" : "页面暂时无法打开";
  const detail = notFound
    ? "你访问的页面不存在，或仍在筹备中。"
    : "服务遇到了意外情况。请稍后刷新；如果问题持续，可以在 GitHub 提交反馈。";
  return (
    <><Navigation lang="zh" current="missing" />
    <main className="system-state">
      <p className="system-state__eyebrow">CMI COMMUNITY</p>
      <h1>{title}</h1>
      <p>{detail}</p>
      <a href="/?lang=zh">回到官网首页</a>
    </main></>
  );
}
