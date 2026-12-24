import type { ReactNode } from "react";
import { Asterisk } from "@phosphor-icons/react/ssr";

export function CollectionIntro({ title, note, children }: { title: string; note: string; children?: ReactNode }) {
  return <header className="cm-collection-intro">
    <div>
      <h1><Asterisk weight="bold" aria-hidden />{title}</h1>
      <p>{note}</p>
    </div>
    {children}
  </header>;
}
