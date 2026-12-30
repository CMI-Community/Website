import { useState } from "react";
import type { Board } from "./live-model";
import { absolute, type LogItem } from "./participation-log";
import { roastLabel, stepName, type Recipe } from "./sugar";

export function Candy({ recipe: r }: { recipe?: Recipe }) {
  const burnt = r?.result === "burnt",
    back = r?.result === "back";
  return (
    <svg className="px-candy" viewBox="0 0 46 16" aria-hidden="true" shapeRendering="crispEdges">
      <path fill="#753722" d="M0 8H46V11H0Z" />
      <path fill="#fbc473" d="M0 8H46V9H0Z" />
      {(r?.colors ?? ["#ffc7a3", "#fff0b4", "#b3e7c9"]).map((color, i) => (
        <g key={i} transform={`translate(${3 + i * 11},1)`}>
          <path d="M2 0H8V1H10V12H8V14H2V13H0V2H2Z" fill={burnt ? "#4f2826" : back ? color : "#e9933d"} />
          <path d="M1 3H9V10H8V12H2V11H1Z" fill={color} opacity={burnt ? 0.16 : 0.78} />
          <path
            d="M1 9H4V10H6V8H9V12H8V13H2V12H1Z"
            fill={burnt ? "#241b28" : "#ac4f2c"}
            opacity={back ? 0.16 : 0.93}
          />
          <path d="M2 2H7V3H3V5H2Z" fill={burnt ? "#c88758" : "#fff7dc"} />
          <path d="M6 6H8V7H6ZM3 9H4V11H3Z" fill={burnt ? "#231626" : "#d87b30"} />
        </g>
      ))}
    </svg>
  );
}

export function Plate({
  board,
  own,
  zh,
  active,
  open,
}: {
  board?: Board;
  own: LogItem[];
  zh: boolean;
  active: boolean;
  open: () => void;
}) {
  const latest = board?.tray?.recent.find((r) => r.recipe?.result !== "back");
  const mine = own.find((r) => r.recipe?.result !== "back");
  const dish = mine?.pending || mine?.localOnly ? mine : latest;
  const total = board?.roasts ?? 0;
  return (
    <button
      className="px-plate"
      type="button"
      aria-label={(zh ? "棉花糖盘 · 全场 " : "Marshmallows · Total ") + total}
      aria-expanded={active}
      title={zh ? "围炉糖盘" : "Fireside plate"}
      onClick={open}
    >
      <span className="px-enamel">
        <svg viewBox="0 0 72 32" aria-hidden="true" shapeRendering="crispEdges">
          <ellipse cx="36" cy="24" rx="34" ry="6" fill="#170f1c" opacity=".6" />
          <path fill="#1c3642" d="M2 11H70L63 22H56V25H47V27H25V25H14V22H9Z" />
          <path fill="#427f83" d="M2 11H70L62 21H55V23H45V25H27V23H14V21H9Z" />
          <ellipse cx="36" cy="12" rx="34" ry="10" fill="#f4be68" />
          <ellipse cx="36" cy="11" rx="34" ry="9" fill="#ffe4a5" />
          <ellipse cx="36" cy="11" rx="29" ry="7" fill="#496270" />
          <ellipse cx="36" cy="12" rx="26" ry="5" fill="#a8c3ae" />
          <path stroke="#f8ffce" strokeWidth="2" d="M9 17H15M16 19H23M25 20H29" />
        </svg>
        {dish?.recipe ? (
          <span key={dish.recipe.start} className="px-plated">
            <Candy recipe={dish.recipe} />
          </span>
        ) : (
          <span className="px-honey">✦</span>
        )}
      </span>
      <b>× {total}</b>
    </button>
  );
}

export function RoastDetails({ recipe: r, zh }: { recipe: Recipe; zh: boolean }) {
  return (
    <details className="px-steps">
      <summary>
        <Candy recipe={r} />
        {roastLabel(r, zh)}
      </summary>
      <small>
        {r.chat ? (zh ? "弹幕串糖" : "Chat candy") : zh ? "自动穿串" : "Auto"} ·{" "}
        {absolute(r.start).slice(0, 10)}
      </small>
      <ol>
        {r.steps.map(([step, offset], index) => (
          <li key={index}>
            <time>{absolute(r.start + offset).slice(11)}</time> {stepName[step][zh ? 0 : 1]}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function SugarTray({
  board,
  own,
  zh,
  log,
}: {
  board?: Board;
  own: LogItem[];
  zh: boolean;
  log: () => void;
}) {
  const [personal, show] = useState(false),
    [limit, more] = useState(8);
  const tray = board?.tray;
  const total = personal ? own.filter((r) => r.recipe?.result !== "back").length : (board?.roasts ?? 0);
  const rows = personal
    ? own
        .slice(0, limit)
        .map((r) => ({ author: r.name, recipe: r.recipe, pending: r.pending, localOnly: r.localOnly }))
    : (tray?.recent ?? []);
  const gold = personal ? own.filter((r) => r.recipe?.result === "gold").length : (tray?.gold ?? 0);
  const burnt = personal ? own.filter((r) => r.recipe?.result === "burnt").length : (tray?.burnt ?? 0);
  return (
    <>
      <div className="px-options px-pair px-tray-tabs">
        <button aria-pressed={!personal} onClick={() => show(false)}>
          {zh ? "全场" : "All"} · {board?.roasts ?? 0}
        </button>
        <button aria-pressed={personal} onClick={() => show(true)}>
          {zh ? "我的" : "Mine"} · {own.filter((r) => r.recipe?.result !== "back").length}
        </button>
      </div>
      <div className="px-tray-counts">
        <span>
          {zh ? "金黄" : "Golden"} <b>{gold}</b>
        </span>
        <span>
          {zh ? "焦了" : "Charred"} <b>{burnt}</b>
        </span>
      </div>
      {!total && !rows.length && (
        <p>{zh ? "三颗都亮起来时，把糖串拿离火焰。" : "Lift the skewer when all three glow."}</p>
      )}
      <div className="px-tray-rows">
        {rows.map(
          (r, i) =>
            r.recipe && (
              <article key={r.recipe.start + "-" + i}>
                <span>
                  {r.author || (zh ? "匿名" : "Guest")}
                  <small>
                    {"pending" in r && r.pending
                      ? zh
                        ? "待同步"
                        : "Waiting"
                      : "localOnly" in r && r.localOnly
                        ? zh
                          ? "仅本机"
                          : "Local"
                        : absolute(r.recipe.start).slice(11, 19)}
                  </small>
                </span>
                <RoastDetails recipe={r.recipe} zh={zh} />
              </article>
            ),
        )}
      </div>
      {personal ? (
        own.length > limit && (
          <button className="px-text" onClick={() => more(limit + 12)}>
            {zh ? "更早的糖串" : "Earlier skewers"}
          </button>
        )
      ) : (
        <button className="px-text" onClick={log}>
          {zh ? "翻看篝火记录" : "Fire log"} ↗
        </button>
      )}
    </>
  );
}
