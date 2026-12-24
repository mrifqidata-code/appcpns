type Props = {
  ukuran?: number;
  terisi?: boolean;
};

const base = (ukuran: number) => ({
  width: ukuran,
  height: ukuran,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
});

export function IkonBeranda({ ukuran = 20 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-5.5h3V21H18a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

export function IkonLatihan({ ukuran = 20 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

export function IkonTryout({ ukuran = 20 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5" />
      <path d="M9.5 2h5" />
    </svg>
  );
}

export function IkonAnalitik({ ukuran = 20 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </svg>
  );
}

export function IkonProfil({ ukuran = 20 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </svg>
  );
}

export function IkonKembali({ ukuran = 18 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

export function IkonApi({ ukuran = 16 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M12 2c.5 3.5-2 5-2 8a4 4 0 0 0 8 0c0-2-1-3.5-2-5-1 1.5-2 2-2.5 2C14.5 5 13.5 3 12 2Z" />
      <path d="M8.5 14.5A3.5 3.5 0 0 0 12 21a5 5 0 0 0 5-5" />
    </svg>
  );
}

export function IkonBookmark({ ukuran = 16, terisi = false }: Props) {
  return (
    <svg {...base(ukuran)} fill={terisi ? "currentColor" : "none"}>
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

export function IkonPetir({ ukuran = 16 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
    </svg>
  );
}

export function IkonUlang({ ukuran = 16 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function IkonBagikan({ ukuran = 16 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="m8.2 10.9 7.6-4.4M8.2 13.1l7.6 4.4" />
    </svg>
  );
}

export function IkonPanahKanan({ ukuran = 16 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export function IkonKeluar({ ukuran = 18 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function IkonMahkota({ ukuran = 20 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18Z" />
      <path d="M4 21h16" />
    </svg>
  );
}

export function IkonRiwayat({ ukuran = 20 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1Z" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </svg>
  );
}

export function IkonGrid({ ukuran = 20 }: Props) {
  return (
    <svg {...base(ukuran)}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function IkonMata({ ukuran = 17, terisi = false }: Props) {
  if (terisi) {
    return (
      <svg {...base(ukuran)}>
        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C5 20 1 12 1 12a21.8 21.8 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
        <path d="m1 1 22 22" />
      </svg>
    );
  }
  return (
    <svg {...base(ukuran)}>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
