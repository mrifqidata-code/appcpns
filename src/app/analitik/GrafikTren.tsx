type TitikTren = {
  label: string;
  total: number;
  lulus: boolean;
};

export default function GrafikTren({ data }: { data: TitikTren[] }) {
  if (data.length === 0) return null;

  const w = 440;
  const h = 160;
  const padX = 28;
  const padY = 20;
  const maxVal = Math.max(550, ...data.map((d) => d.total));
  const minVal = 0;
  const ambangTotal = 311; // 65 + 80 + 166

  const xOf = (idx: number) =>
    data.length === 1 ? w / 2 : padX + (idx / (data.length - 1)) * (w - padX * 2);
  const yOf = (val: number) =>
    h - padY - ((val - minVal) / (maxVal - minVal)) * (h - padY * 2);

  const path = data.map((d, idx) => `${idx === 0 ? "M" : "L"} ${xOf(idx)} ${yOf(d.total)}`).join(" ");
  const yAmbang = yOf(ambangTotal);

  return (
    <div className="kartu" style={{ padding: 12 }}>
      <div className="baris-aksi" style={{ fontSize: 13 }}>
        <strong>Grafik skor total</strong>
        <span className="muted">Garis putus = 311 (batas minimal)</span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label="Grafik tren skor total tryout"
        style={{ width: "100%", height: "auto", display: "block", overflow: "visible" }}
      >
        <line
          x1={padX}
          y1={yAmbang}
          x2={w - padX}
          y2={yAmbang}
          stroke="var(--peringatan)"
          strokeDasharray="4 4"
          strokeWidth={1.5}
        />
        <text x={w - padX} y={yAmbang - 4} textAnchor="end" fontSize="10" fill="var(--peringatan)">
          311
        </text>
        {data.length > 1 && (
          <path d={path} fill="none" stroke="var(--brand)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        )}
        {data.map((d, idx) => {
          const cx = xOf(idx);
          const cy = yOf(d.total);
          return (
            <g key={`${d.label}-${idx}`}>
              <circle
                cx={cx}
                cy={cy}
                r={5}
                fill={d.lulus ? "var(--sukses)" : "var(--brand)"}
                stroke="var(--permukaan)"
                strokeWidth={2}
              />
              <text x={cx} y={cy - 9} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--fg)">
                {d.total}
              </text>
              <text x={cx} y={h - 3} textAnchor="middle" fontSize="10" fill="var(--muted)">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
