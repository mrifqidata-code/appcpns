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
