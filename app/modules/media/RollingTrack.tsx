import { Fragment, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import "./rolling-track.css";

const query = "(prefers-reduced-motion: reduce)";
function subscribe(notify: () => void) {
  const media = matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

interface TrackProps {
  className: string;
  setClass: string;
  count: number;
  lanes?: number;
  vertical?: boolean;
  reverse: boolean;
  distance: (index: number) => number;
  extent: number;
  seconds: number;
  renderItem: (index: number, duplicate: boolean) => ReactNode;
}

// One compositor animation moves exactly one row/column. Rotate keyed items at
// the boundary, keeping their decoded previews and avoiding a catalog-sized layer.
export function RollingTrack({
  className, setClass, count, lanes = 1, vertical = false, reverse,
  distance, extent, seconds, renderItem,
}: TrackProps) {
  const reduced = useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => true);
  const [offset, setOffset] = useState(0);
  if (!count) return null;
  const start = reduced ? 0 : offset - (reverse ? lanes : 0);
  const indexOf = (i: number) => ((start + i) % count + count) % count;
  const step = distance(indexOf(0));
  // With motion disabled the user can pan the single, unanimated set.
  // The media observer still keeps out-of-view images unloaded.
  let total = count;
  if (!reduced) {
    let length = 0;
    total = 0;
    while (length < extent + step) {
      length += Math.max(1, distance(indexOf(total)));
      total += lanes;
    }
  }
  return <div className={className} data-rolling-axis={vertical ? "y" : "x"}
    style={{
      "--roll-step": -step + "px",
      animationName: vertical ? "museum-row" : "museum-column",
      animationDuration: seconds + "s",
      animationTimingFunction: "linear",
      animationIterationCount: "infinite",
      animationDelay: "0s",
      animationDirection: reverse ? "reverse" : "normal",
    } as CSSProperties}
    onAnimationIteration={event => {
      if (event.target !== event.currentTarget) return;
      flushSync(() => setOffset(value => value + (reverse ? -lanes : lanes)));
    }}>
    <div className={setClass}>
      {Array.from({ length: total }, (_, i) =>
        <Fragment key={start + i}>{renderItem(indexOf(i), i >= count)}</Fragment>)}
    </div>
  </div>;
}
