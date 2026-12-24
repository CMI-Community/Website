import { Outlet, useLocation } from "react-router";
import { Navigation } from "../modules/welcome/Navigation";
import type { Section } from "../modules/welcome/Trail";

export default function Subpage() {
  const { pathname, search } = useLocation();
  const en = /^\/(en|th)\//.test(pathname) || new URLSearchParams(search).get("lang") === "en";
  const current: Section = pathname === "/privacy" ? "privacy"
    : pathname === "/archive/posters" ? "archive"
    : pathname.includes("/project/") ? pathname.endsWith("/recap") ? "recap" : "project"
    : "missing";
  return <>
    <Navigation lang={en ? "en" : "zh"} current={current} search={search} projectPath={pathname.replace(/\/recap\/?$/, "")} />
    <Outlet />
  </>;
}
