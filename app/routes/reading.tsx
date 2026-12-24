import { Outlet, useLocation } from "react-router";
import { Navigation } from "../modules/welcome/Navigation";
import "../modules/welcome/navigation.css";
import "./reading.css";

export default function Reading() {
  const { pathname, search } = useLocation();
  const series = pathname.startsWith("/series");
  const en = new URLSearchParams(search).get("lang") === "en";
  return <>
    <Navigation lang={en ? "en" : "zh"} current={series ? "series" : "blog"} search={search} />
    <Outlet />
  </>;
}
