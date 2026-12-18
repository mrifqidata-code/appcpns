export default function KerangkaMemuat({ judul = "Memuat halaman…" }: { judul?: string }) {
  return (
    <div className="kolom" aria-busy="true" aria-label={judul}>
      <div className="skeleton-garis" style={{ width: "36%", height: 14 }} />
      <div className="skeleton-garis" style={{ width: "62%", height: 26, marginBottom: 6 }} />
      <div className="kartu">
        <div className="skeleton-garis" style={{ width: "48%", height: 16 }} />
        <div className="skeleton-garis" style={{ width: "100%", height: 10 }} />
        <div className="skeleton-garis" style={{ width: "80%", height: 14 }} />
      </div>
      <div className="kartu">
        <div className="skeleton-garis" style={{ width: "55%", height: 16 }} />
        <div className="skeleton-garis" style={{ width: "100%", height: 42, borderRadius: 12 }} />
      </div>
      <span className="muted" style={{ fontSize: 13 }}>{judul}</span>
    </div>
  );
}
