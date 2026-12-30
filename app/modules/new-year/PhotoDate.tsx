// An old photo may only have a known date. Keep its original wall clock across time zones.
export function Captured({ value, zh }: { value?: string | null; zh: boolean }) {
  if (!value) return null;
  return (
    <time className="ny-captured" dateTime={value}>
      {zh ? "拍于 " : "Taken "}
      {value.replace("T", " ")}
    </time>
  );
}

export function PhotoDate({
  zh,
  disabled,
  value = "",
  onChange,
}: {
  zh: boolean;
  disabled: boolean;
  value?: string;
  onChange: (value: string) => void;
}) {
  const [day, time] = value.split("T");
  return (
    <div className="ny-photo-date">
      <label>
        {zh ? "拍摄日期 · 选填" : "Date taken · optional"}
        <input
          type="date"
          disabled={disabled}
          value={day}
          max="9999-12-31"
          onChange={(e) => {
            const date = e.target.value;
            onChange(date && time ? date + "T" + time : date);
          }}
        />
      </label>
      <label>
        {zh ? "当地时间 · 选填" : "Local time · optional"}
        <input
          type="time"
          disabled={disabled || !day}
          value={time || ""}
          onChange={(e) => onChange(day + (e.target.value ? "T" + e.target.value : ""))}
        />
      </label>
      {value && !disabled && (
        <button type="button" className="ny-link" onClick={() => onChange("")}>
          {zh ? "清除拍摄时间" : "Clear date and time"}
        </button>
      )}
    </div>
  );
}
