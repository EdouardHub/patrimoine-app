import { describe, expect, it } from "vitest";
import { ecarter, type Boite } from "../plateau";

const touchent = (l: Boite[]) =>
  l.some((a, i) => l.slice(i + 1).some((b) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h));
const poser = (l: Boite[]) => {
  const pas = ecarter(l);
  return l.map((b, i) => ({ ...b, x: b.x + pas[i][0], y: b.y + pas[i][1] }));
};

describe("les étiquettes du plateau", () => {
  it("ne bougent pas quand elles ne se touchent pas", () => {
    expect(ecarter([{ x: 0, y: 0, l: 80, h: 40 }, { x: 120, y: 0, l: 80, h: 40 }])).toEqual([[0, 0], [0, 0]]);
  });

  it("s'écartent sur le côté quand elles se touchent par le bord", () => {
    const l = [{ x: 590, y: 495, l: 142, h: 48 }, { x: 725, y: 483, l: 138, h: 47 }];
    expect(touchent(l)).toBe(true);
    const pas = ecarter(l);
    expect(touchent(poser(l))).toBe(false);
    for (const [x, y] of pas) {
      expect(Math.abs(x)).toBeLessThan(8);
      expect(y).toBe(0);
    }
  });

  it("montent quand elles sont l'une sur l'autre, sans descendre sur le toit", () => {
    const l = [{ x: 0, y: 30, l: 120, h: 46 }, { x: 10, y: 0, l: 120, h: 46 }];
    const pas = ecarter(l);
    expect(touchent(poser(l))).toBe(false);
    expect(pas[0]).toEqual([0, 0]);
    expect(pas[1][1]).toBeLessThan(0);
  });

  it("se dégagent aussi à douze", () => {
    const l = Array.from({ length: 12 }, (_, i) => ({ x: (i % 4) * 78, y: Math.floor(i / 4) * 70 + (i % 4) * 9, l: 92, h: 26 }));
    expect(touchent(poser(l))).toBe(false);
  });
});
