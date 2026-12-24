import { Outlet, useLocation } from "react-router";
import { Navigation } from "../modules/welcome/Navigation";
import "../modules/welcome/collection.css";
import "./reading.css";

export default function Reading() {
  const { pathname, search } = useLocation();
  const series = pathname.startsWith("/series");
  const detail = pathname.split("/").filter(Boolean).length > 1;
  const en = new URLSearchParams(search).get("lang") === "en";
  return <>
    <Navigation lang={en ? "en" : "zh"} current={series ? detail ? "detail" : "series" : detail ? "article" : "blog"} search={search} />
    <Outlet />
  </>;
}
