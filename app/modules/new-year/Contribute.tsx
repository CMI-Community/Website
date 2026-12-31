import { useState } from "react";
import { GlassLogo } from "../welcome/GlassLogo";
import { MemoryUpload } from "./MemoryUpload";
import type { LiveBoard } from "./board";
import type { Collection } from "./collections";
import { Toy } from "./Toys";

export function CollectionEntry({
  zh,
  kind,
  live,
  accepting,
  refresh,
}: {
  zh: boolean;
  kind: Collection;
  live: LiveBoard;
  accepting?: boolean;
  refresh: () => void;
}) {
  const [open, change] = useState(false);
  const memory = kind === "memory";
  const label = memory ? (zh ? "放进相册" : "Add memories") : zh ? "画我的 Logo" : "Make a Logo";
  return (
    <div className={"ny-collection-entry ny-quick-" + kind}>
      {memory || accepting === false ? (
        <button className="ny-object" disabled={!accepting} onClick={() => change(true)}>
          <Toy name={memory ? "camera" : "paint"} />
          {accepting === false ? (zh ? "已暂停" : "Paused") : label}
        </button>
      ) : (
        <GlassLogo
          festival
          zh={zh}
          trigger={
            <>
              <Toy name="paint" />
              {label}
            </>
          }
        />
      )}
      {open && (
        <MemoryUpload
          zh={zh}
          refresh={() => {
            refresh();
            void live.refresh();
          }}
          close={() => change(false)}
        />
      )}
    </div>
  );
}
