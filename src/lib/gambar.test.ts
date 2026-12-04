import { describe, expect, it } from "vitest";
import { gambarOpsi } from "./gambar";

describe("gambarOpsi", () => {
  it("menerima berkas statis /soal/ dan wadah publik Supabase", () => {
    expect(gambarOpsi("img:/soal/figural/s1-a.svg")).toBe("/soal/figural/s1-a.svg");
    expect(gambarOpsi("img:https://abc.supabase.co/storage/v1/object/public/soal-gambar/x/y.png")).toContain("soal-gambar");
  });
  it("menolak asal lain, jalur naik direktori, dan teks biasa", () => {
    expect(gambarOpsi("img:https://evil.example/x.png")).toBeNull();
    expect(gambarOpsi("img:javascript:alert(1)")).toBeNull();
    expect(gambarOpsi("img:/soal/../rahasia.svg")).toBeNull();
    expect(gambarOpsi("img:/lain/x.svg")).toBeNull();
    expect(gambarOpsi("Persatuan Indonesia")).toBeNull();
  });
});
