import { redirect } from "react-router";

export function loader({ request }: { request: Request }) {
  const url = new URL(request.url);
  if (/^\/en\/?$/.test(url.pathname)) {
    url.searchParams.delete("lang");
    return redirect("/" + url.search);
  }
  return null;
}

export function meta() {
  return [{ title: "CMI Community — English" }];
}

export default function EnglishPlaceholder() {
  return (
    <main className="system-state" lang="en">
      <p className="system-state__eyebrow">CMI COMMUNITY</p>
      <h1>Looking for CMI?</h1>
      <p>Visit our English homepage to explore the community and its programs.</p>
      <a href="/">CMI Community</a>
      <a href="/archive/posters">View the poster archive</a>
    </main>
  );
}
