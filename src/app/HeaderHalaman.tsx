import Link from "next/link";
import { IkonKembali } from "./Ikon";

type Props = {
  judul: string;
  kembaliHref?: string;
  kembaliLabel?: string;
  eyebrow?: string;
};

export default function HeaderHalaman({ judul, kembaliHref = "/", kembaliLabel = "Beranda", eyebrow }: Props) {
  return (
    <header className="header-halaman">
      <Link className="kembali" href={kembaliHref}>
        <IkonKembali ukuran={18} />
        <span>{kembaliLabel}</span>
      </Link>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{judul}</h1>
    </header>
  );
}
