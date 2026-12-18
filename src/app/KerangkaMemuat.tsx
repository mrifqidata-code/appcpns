export default function KerangkaMemuat({ judul = "Memuat halaman" }: { judul?: string }) {
  return (
    <div className="kolom" aria-busy="true" aria-label={judul} role="status">
      <div className="skeleton-garis" style={{ width: "32%", height: 14 }} />
      <div className="skeleton-garis" style={{ width: "58%", height: 28, marginBottom: 6 }} />
      <div className="kartu">
        <div className="skeleton-garis" style={{ width: "44%", height: 16 }} />
        <div className="skeleton-garis" style={{ width: "100%", height: 10 }} />
        <div className="skeleton-garis" style={{ width: "76%", height: 14 }} />
      </div>
      <div className="kartu">
        <div className="skeleton-garis" style={{ width: "50%", height: 16 }} />
        <div className="skeleton-garis" style={{ width: "100%", height: 44, borderRadius: 12 }} />
      </div>
    </div>
  );
}
