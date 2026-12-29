import type { Point } from "./core/plan";

const blockDistance = new Intl.NumberFormat("de-AT", {
  maximumFractionDigits: 2,
});
const xyz = ({ x, y, z }: Point) => `${x} / ${y} / ${z}`;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function Measurement({
  a,
  b,
  hasHiddenPoint,
}: {
  a?: Point;
  b?: Point;
  hasHiddenPoint: boolean;
}) {
  if (!a)
    return (
      <>
        Startpunkt wählen.
        {hasHiddenPoint && (
          <small>Messpunkt außerhalb der aktuellen Ebene/des Schnitts.</small>
        )}
      </>
    );
  if (!b)
    return (
      <>
        A: {xyz(a)} · Endpunkt wählen.
        {hasHiddenPoint && (
          <small>Messpunkt außerhalb der aktuellen Ebene/des Schnitts.</small>
        )}
      </>
    );
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z;
  return (
    <>
      <b>{blockDistance.format(Math.hypot(dx, dy, dz))} Blocks</b>
      <small>
        ΔX {signed(dx)} · ΔY {signed(dy)} · ΔZ {signed(dz)}
      </small>
      <small>
        A: {xyz(a)} · B: {xyz(b)}
      </small>
      {hasHiddenPoint && (
        <small>Messpunkt außerhalb der aktuellen Ebene/des Schnitts.</small>
      )}
    </>
  );
}
