import { useId } from "react";

// Illustrated controls share the same warm highlights as the campsite.
export type ToyName = "camera" | "letter" | "basket" | "mic" | "book" | "radio" | "paint";
export function Toy({ name }: { name: ToyName }) {
  const id = "prop" + useId().replace(/[^a-z0-9]/gi, "");
  const shade = (n: string) => "url(#" + id + n + ")";
  const gold = shade("gold"),
    jade = shade("jade"),
    coral = shade("coral"),
    ivory = shade("ivory"),
    ink = "#16263d";
  const gradients = [
    ["gold", "#ffe696", "#fabe50", "#d56831"],
    ["jade", "#a7dfc4", "#58b5a9", "#266878"],
    ["coral", "#ffc193", "#f37858", "#b53937"],
    ["ivory", "#fff9d9", "#ffedbf", "#e0aa70"],
  ];
  return (
    <svg
      aria-hidden="true"
      className={"ny-toy ny-toy-" + name}
      viewBox="0 0 128 106"
      fill="none"
      stroke={ink}
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        {gradients.map(([n, a, b, c]) => (
          <linearGradient key={n} id={id + n} x1="0" y1="0" x2=".15" y2="1">
            <stop stopColor={a} />
            <stop offset=".59" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
      </defs>
      {name === "camera" && (
        <g transform="rotate(-8 64 53)">
          <path d="M20 39v-9q0-5 5-5h10q6 0 6 6v8" fill={coral} />
          <path d="M42 36l7-16q1-3 6-3h23q4 0 6 4l6 16" fill={gold} />
          <rect x="9" y="33" width="110" height="61" rx="11" fill={jade} />
          <path d="M10 55V42q1-10 10-10h89q10 0 10 10v13Z" fill={ivory} />
          <rect x="94" y="38" width="15" height="10" fill={ink} rx="3" />
          <path d="M99 41h5" stroke="white" strokeWidth="2" />
          <circle cx="25" cy="46" r="5" fill={coral} />
          <circle cx="63" cy="62" r="31" fill={gold} />
          <circle cx="63" cy="62" r="23" fill={ink} />
          <circle cx="63" cy="62" r="17" fill={jade} />
          <circle cx="64" cy="62" r="11" fill="#24375d" />
          <circle cx="57" cy="55" r="5" stroke="none" fill="white" />
          <path d="M70 72q6-3 7-9" stroke="#fffbd7" />
          <path d="M97 27l4-10m5 11 10-8m-6 15 11-1" stroke="#f9b444" strokeWidth="4" />
        </g>
      )}
      {name === "letter" && (
        <g transform="rotate(7 64 53)">
          <path d="M9 45 57 10q7-6 14 0l47 35v44H9Z" fill={coral} />
          <rect x="24" y="20" width="81" height="65" rx="3" fill={ivory} />
          <path d="M37 35h35m-35 9h52m-52 9h46" opacity=".42" strokeWidth="2" />
          <path d="M9 45 64 74 118 45v41q0 9-7 9H16q-7 0-7-8Z" fill={gold} />
          <path d="M12 91 59 61q4-3 9 0l48 30" fill="#ffdd82" />
          <circle cx="64" cy="64" r="15" fill={coral} />
          <path fill="#fff4bd" stroke="none" d="M64 73C38 52 64 54 64 61 64 54 90 52 64 73" />
        </g>
      )}
      {name === "basket" && (
        <g transform="rotate(-5 64 53)">
          <path
            d="M40 57q-6-11-22-20C4 26 6 8 18 8q10-1 13 16-2-23 11-21 9 3 3 24c5-12 21-13 16 4L53 56"
            fill="#83b46a"
          />
          <path d="M31 24l14 36M19 30l13 6m9-8-5 12" />
          <rect x="87" y="-12" width="24" height="72" rx="12" transform="rotate(28 69 23)" fill={gold} />
          <path d="m96 20 12 2M90 30l11 2m-17 8 12 2" stroke="#ad5a2d" />
          <circle cx="73" cy="40" r="17" fill={coral} />
          <path d="m64 22 7 4 4-9 5 8" stroke="#28614c" strokeWidth="5" />
          <path d="M14 53h101l-9 36q-2 8-9 8H33q-8 0-10-8Z" fill={gold} />
          <rect x="8" y="45" width="113" height="15" rx="6" fill={jade} />
          <path d="M35 68l4 17m13-17 2 17m17-17v17m18-17-4 17" strokeWidth="6" />
          <circle cx="67" cy="52" r="7" fill={ivory} />
          <path d="M63 50 30 17m42 33 27-31" strokeWidth="6" />
        </g>
      )}
      {name === "mic" && (
        <g transform="rotate(-10 64 53)">
          <path d="M63 66v25m-23 4q22-9 46 0l3 4H37Z" strokeWidth="6" fill={gold} />
          <path d="M31 43q0 37 33 37 30 0 30-38" stroke={ink} strokeWidth="10" />
          <path d="M31 43q0 37 33 37 30 0 30-38" stroke={gold} strokeWidth="4" />
          <rect x="40" y="6" width="45" height="62" rx="22" fill={coral} />
          <path d="M43 24h11m17 0h12M40 33h15m16 0h13M42 42h13m16 0h13" strokeWidth="4" />
          <circle cx="63" cy="55" r="4" fill="#fff9be" stroke="none" />
          <path d="M53 16q4-5 15-4" stroke="#fff5c8" />
          <path
            d="M98 30q9 7 3 16m6-23q14 11 6 28M27 24q-9 7-5 15M18 16Q5 28 11 42"
            stroke="#ffc467"
            strokeWidth="4"
          />
        </g>
      )}
      {name === "book" && (
        <g transform="rotate(9 64 53)">
          <path d="M22 21 95 7l13 68q3 11-6 13L33 102Z" fill={coral} />
          <path d="M24 23q-11 5-7 16l9 54q2 10 12 6l65-15-2-19Z" fill={ivory} />
          <path d="M19 19 93 5l11 65-73 15q-8 2-6 9L14 29q-2-8 5-10Z" fill={jade} />
          <path d="M29 20 39 80M44 90l50-11" opacity=".55" />
          <rect x="43" y="26" width="44" height="36" transform="rotate(-9 65 44)" fill={ivory} rx="2" />
          <path d="m64 28 4 8 10 1-6 8 3 9-10-4-8 6 1-11-8-6 9-2Z" fill={coral} strokeWidth="2" />
          <path d="m78 80 4 21 8-7 10 3-5-21" fill={gold} />
        </g>
      )}
      {name === "paint" && (
        <g transform="rotate(-9 64 53)">
          <path d="M63 11c48-4 75 50 42 52-31 0-5 23-32 30C-6 105-4 14 63 11Z" fill={ivory} />
          <circle cx="64" cy="68" r="11" fill={ink} />
          {[
            [29, 60],
            [37, 34],
            [64, 27],
            [89, 39],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="9" fill={[coral, gold, jade, "#a288d0"][i]} />
          ))}
          <path d="M99 70 118 7Q104 0 86 65Z" fill={coral} />
          <path d="m87 61 13 6-5 9-12-6Z" fill={gold} />
          <path d="M84 71c-16 5-7 12-15 23 16 0 27-5 26-18Z" fill={jade} />
        </g>
      )}
      {name === "radio" && (
        <g transform="rotate(-4 64 53)">
          <path d="M25 31 76 6M47 26V17h43v12" strokeWidth="5" />
          <circle cx="76" cy="6" r="4" fill={ivory} />
          <rect x="6" y="27" width="116" height="65" rx="12" fill={jade} />
          <path d="M17 32h83" stroke="#fffbce" opacity=".67" />
          <circle cx="41" cy="59" r="26" fill={gold} />
          <circle cx="41" cy="59" r="19" fill="#34435d" />
          <path d="M30 51h22m-25 8h29m-26 8h22" stroke="#f4b853" />
          <rect x="73" y="40" width="40" height="17" rx="3" fill={ivory} />
          <path d="M79 43v4m8-4v4m8-4v4m8-4v4" strokeWidth="1.8" />
          <path d="M91 45v9" stroke="#ed4e3d" />
          <circle cx="83" cy="73" r="10" fill={coral} />
          <circle cx="105" cy="73" r="8" fill={ivory} />
          <path d="m83 73 4-4m18 4 3-3" strokeWidth="2.6" />
          <path d="m100 19 4-9m4 13 10-6" stroke="#ffdd77" strokeWidth="4" />
        </g>
      )}
    </svg>
  );
}
