// Little objects from the year, drawn at the same scale as the paper scraps.
const sun = "#ffd157",
  pink = "#f27f66",
  blue = "#8ec9d6",
  ink = "#283447",
  green = "#338677",
  white = "#fff4ce";
const prints: Record<string, React.ReactNode> = {
  table: (
    <>
      <path d="M49 71q6 17 33 16t29-15" fill={green} />
      <path d="M23 39Q29 78 80 79t58-40" fill={pink} />
      <ellipse cx="80" cy="38" rx="57" ry="17" fill={white} />
      <ellipse cx="80" cy="41" rx="49" ry="11" fill={sun} />
      <path d="M44 44q-1-17 14-12 2-8 11-3t5 14m11 5q13-18 21-6 8-2 11 0" fill={white} />
      <path d="M78 39q-20-10-12-19 20 0 12 19 20-22 26-14-1 12-26 14" fill={green} />
      <path d="m104 32 43-29m-38 37 43-25" strokeWidth="5" />
      <path d="M35 55q50 22 94 0" stroke={white} />
      <path d="M47 21C34 8 55 14 45 3M58 19Q51 15 59 9M83 16c-14-9 8-6 0-14" stroke="#ac543b" />
    </>
  ),
  school: (
    <>
      <path d="M31 70V10h88v59M40 69V19h70v51" fill={blue} />
      <path d="m24 69 13-7h78l12 7v13H24Z" fill={white} />
      <path d="M25 69h101M32 75h13m65 0h8" />
      <path d="M56 62V47l22-9 19 8v16l-20 5Z" fill={sun} />
      <path d="m57 47 21 7 19-8M78 54v12M40 26h69" />
      <path d="M63 19h25v12h-8l-4 6-4-6h-9Z" fill={pink} />
      <circle cx="123" cy="16" r="13" fill={green} />
      <circle cx="123" cy="16" r="5" fill={white} />
      <path d="M117 5Q90-4 83 8m52 38 6-6m-6 14 11 1m-26-19 2 6" />
    </>
  ),
  lawn: (
    <>
      <path d="M19 78q27-23 61-10Q90 58 144 76l-33 8Z" fill={green} />
      <path
        d="M78 37Q28 48 30 26 30 12 51 14 59-4 76 10 90-3 104 12 128 8 128 30q-1 14-46 9"
        fill="#aaca75"
      />
      {[
        [-38, 20, -11],
        [38, 18, 10],
        [0, 0, 5],
      ].map(([x, y, r], i) => (
        <g key={i} transform={"translate(" + (79 + x) + " " + (24 + y) + ") rotate(" + r + ")"}>
          <circle cy="0" r="6" fill={white} />
          <path d="M0 6V28m-14-29L0 13 15-4M-10 39 0 26l9 13" strokeWidth="5" />
          <path d="M-8 7 7 7 10 25-9 25Z" fill={[blue, sun, pink][i]} />
        </g>
      ))}
      <path d="m23 70-6-6m120 4 7-11m-10 8-1-9" />
    </>
  ),
  home: (
    <>
      <circle cx="108" cy="25" r="22" fill={sun} stroke="none" />
      <path d="M14 66 44 28 81 63 105 35 148 65 94 73Z" fill={green} />
      <path d="M45 42v36h60V39L77 22Z" fill={white} />
      <path d="m30 47 47-34 44 35-11 2-35-25-34 25Z" fill={pink} />
      <path d="M53 76V54h17v22m10-23h15v13H80Zm0 6h15m-7-6v13M28 78l111 2M21 25l8-8 8 5m-1-13 7-3 6 5" />
      <path d="M122 79V64m-11-4 10-22 13 23Z" fill={blue} />
    </>
  ),
  map: (
    <>
      <path d="m17 25 40-15 41 14 34-11 10 57-41 13-40-14-40 13Z" fill={white} />
      <path
        d="m20 25 32-11 3 23-34 13Zm40 21 36-18 2 49-34-11m41-4 28-22 4 20-32 16"
        fill="#96c680"
        stroke="none"
      />
      <path d="M21 54q17-14 36-7l43 13 34-31" stroke={blue} strokeWidth="7" />
      <path d="m57 11 4 58m37-44 3 58" opacity=".6" />
      <path d="M31 65Q31 38 46 34t24 4q14 13 41 11" strokeDasharray="3 6" />
      <path d="M110 49Q78 24 94 10q17-15 31 0 14 16-15 39Z" fill={pink} />
      <circle cx="110" cy="20" r="7" fill={white} />
    </>
  ),
  radio: (
    <>
      <path d="M31 28 83 4M46 29V16h63v15" strokeWidth="4" />
      <rect x="20" y="28" width="120" height="53" rx="11" fill={green} />
      <circle cx="51" cy="54" r="21" fill={white} />
      <circle cx="51" cy="54" r="15" fill={pink} />
      <path d="M42 46h18M39 54h24M42 62h18M80 39h49v12H80Z" fill={sun} />
      <circle cx="90" cy="65" r="9" fill={white} />
      <circle cx="114" cy="65" r="9" fill={white} />
      <path d="M103 39v11m-13 14 5-6m19 6-3-6m6-42 6-9m5 13 12-8" />
    </>
  ),
};
export function Keepsake({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 160 92"
      stroke={ink}
      strokeWidth="3.25"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
      aria-hidden="true"
    >
      {prints[name]}
    </svg>
  );
}
