import { useLocation } from "react-router";
import { Navigation } from "../modules/welcome/Navigation";
import "../modules/welcome/collection.css";
import { Directory } from "../modules/welcome/Directory";

export const meta = () => [
  { title: "社区工具｜CMI Community" },
  { name: "description", content: "清迈社区伙伴共同制作的日常工具与项目。" },
  { tagName: "link", rel: "canonical", href: "https://cmi.community/tools" },
];

export default function Tools() {
  const { search } = useLocation();
  const en = new URLSearchParams(search).get("lang") === "en";
  return <>
    <Navigation current="tools" lang={en ? "en" : "zh"} search={search} />
    <Directory en={en} />
  </>;
}
