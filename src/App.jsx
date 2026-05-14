import React, { useMemo, useState } from "react";

const sources = {
  AKSU: {
    label: "Aksu et al., Turk J Pediatr 2006;48:19-24. PMID: 16562781",
    method: "Nefelometría; Dade Behring BN2",
    dataType: "Media geométrica ± DE en 0–30 días",
    zMethod: "Z calculado desde media geométrica y DE publicada",
  },
  MAYO: {
    label: "Mayo Clinic Laboratories Pediatric Catalog — Test ID IMMG",
    method: "Nefelometría; Siemens Nephelometer II",
    dataType: "Intervalo de referencia por edad",
    zMethod: "Z calculado desde intervalo: media=(LI+LS)/2; DE=(LS-LI)/3.92",
  },
};

const referenceData = [
  {
    ageMin: 0,
    ageMax: 1,
    label: "0–30 días",
    source: "AKSU",
    IgG: { mean: 884.2, sd: 230.4 },
    IgA: { mean: 5.7, sd: 0.2 },
    IgM: { mean: 18.5, sd: 3.5 },
  },
  { ageMin: 1, ageMax: 5, label: "1–<5 meses", source: "MAYO", IgG: [100, 334], IgA: [7, 37], IgM: [26, 122] },
  { ageMin: 5, ageMax: 9, label: "5–<9 meses", source: "MAYO", IgG: [164, 588], IgA: [16, 50], IgM: [32, 132] },
  { ageMin: 9, ageMax: 15, label: "9–<15 meses", source: "MAYO", IgG: [246, 904], IgA: [27, 66], IgM: [40, 143] },
  { ageMin: 15, ageMax: 24, label: "15–<24 meses", source: "MAYO", IgG: [313, 1170], IgA: [36, 79], IgM: [46, 152] },
  { ageMin: 24, ageMax: 48, label: "2–<4 años", source: "MAYO", IgG: [295, 1156], IgA: [27, 246], IgM: [37, 184] },
  { ageMin: 48, ageMax: 84, label: "4–<7 años", source: "MAYO", IgG: [386, 1470], IgA: [29, 256], IgM: [37, 224] },
  { ageMin: 84, ageMax: 120, label: "7–<10 años", source: "MAYO", IgG: [462, 1682], IgA: [34, 274], IgM: [38, 251] },
  { ageMin: 120, ageMax: 156, label: "10–<13 años", source: "MAYO", IgG: [503, 1719], IgA: [42, 295], IgM: [41, 255] },
  { ageMin: 156, ageMax: 192, label: "13–<16 años", source: "MAYO", IgG: [509, 1580], IgA: [52, 319], IgM: [45, 244] },
  { ageMin: 192, ageMax: 216, label: "16–<18 años", source: "MAYO", IgG: [487, 1327], IgA: [60, 337], IgM: [49, 201] },
];

const analytes = ["IgG", "IgA", "IgM"];

function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  x = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}

function normalCdf(z) {
  return 0.5 * (1 + erf(z / Math.sqrt(2)));
}

function percentileLabel(z) {
  if (!Number.isFinite(z)) return "—";
  const p = normalCdf(z) * 100;
  if (p < 1) return "<1";
  if (p > 99) return ">99";
  return String(Math.round(p));
}

function findAgeRow(ageMonths) {
  return referenceData.find((row) => ageMonths >= row.ageMin && ageMonths < row.ageMax) || null;
}

function calculate(value, row, key) {
  if (!row || value === "" || value === null || Number.isNaN(Number(value))) {
    return {
      low: null,
      high: null,
      z: NaN,
      percentile: "—",
      interpretation: "Sin dato",
      showZPercentile: true,
    };
  }

  const n = Number(value);

  if (row.source === "AKSU") {
    const ref = row[key];
    const low = ref.mean - 1.96 * ref.sd;
    const high = ref.mean + 1.96 * ref.sd;
    const z = (n - ref.mean) / ref.sd;
    const hideZPercentile = key === "IgA" || key === "IgM";

    return {
      low,
      high,
      z,
      percentile: hideZPercentile ? "—" : percentileLabel(z),
      interpretation: n < low ? "Bajo" : n > high ? "Alto" : "Normal",
      showZPercentile: !hideZPercentile,
    };
  }

  const [low, high] = row[key];
  const mean = (low + high) / 2;
  const sd = (high - low) / 3.92;
  const z = (n - mean) / sd;

  return {
    low,
    high,
    z,
    percentile: percentileLabel(z),
    interpretation: n < low ? "Bajo" : n > high ? "Alto" : "Normal",
    showZPercentile: true,
  };
}

function fmt(x, decimals = 1) {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return "—";
  return Number(x).toFixed(decimals);
}

function classNameForInterpretation(text) {
  if (text === "Bajo") return "tag low";
  if (text === "Alto") return "tag high";
  if (text === "Normal") return "tag normal";
  return "tag neutral";
}

export default function App() {
  const [years, setYears] = useState(2);
  const [months, setMonths] = useState(3);
  const [values, setValues] = useState({ IgG: "", IgA: "", IgM: "" });

  const ageMonths = useMemo(() => (Number(years) || 0) * 12 + (Number(months) || 0), [years, months]);
  const ageRow = useMemo(() => findAgeRow(ageMonths), [ageMonths]);
  const source = ageRow ? sources[ageRow.source] : null;

  const results = useMemo(() => {
    if (!ageRow) return [];
    return analytes.map((key) => ({ key, value: values[key], ...calculate(values[key], ageRow, key) }));
  }, [ageRow, values]);

  const exportPDF = () => window.print();

  return (
    <div className="page">
      <style>{`
        body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #f1f5f9; color: #0f172a; }
        .page { max-width: 1100px; margin: 0 auto; padding: 24px; }
        .hero { background: #0f172a; color: white; padding: 28px; border-radius: 20px; margin-bottom: 20px; }
        .hero h1 { margin: 10px 0; font-size: 30px; }
        .badge { display: inline-block; border: 1px solid #94a3b8; border-radius: 999px; padding: 6px 10px; margin-right: 8px; font-size: 13px; }
        .layout { display: grid; grid-template-columns: 330px 1fr; gap: 20px; }
        .card { background: white; border: 1px solid #e2e8f0; border-radius: 20px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
        label { display: block; font-weight: 600; margin: 12px 0 6px; }
        input { width: 100%; box-sizing: border-box; padding: 10px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 16px; }
        .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .agebox { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 14px; margin: 16px 0; }
        .agebox .big { font-size: 26px; font-weight: 700; }
        table { width: 100%; border-collapse: collapse; overflow: hidden; border-radius: 14px; }
        th { background: #1e293b; color: white; padding: 11px; text-align: left; font-size: 14px; }
        td { border-bottom: 1px solid #e2e8f0; padding: 11px; background: white; }
        .right { text-align: right; }
        .tag { display: inline-block; border-radius: 999px; padding: 8px 14px; font-weight: 800; border: 1px solid; font-size: 15px; min-width: 76px; text-align: center; }
        .low { background: #fee2e2; color: #991b1b; border-color: #fecaca; }
        .high { background: #fef3c7; color: #92400e; border-color: #fde68a; }
        .normal { background: #dcfce7; color: #166534; border-color: #bbf7d0; }
        .neutral { background: #f1f5f9; color: #334155; border-color: #cbd5e1; }
        .note { margin-top: 16px; padding: 14px; border-radius: 14px; background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a; font-size: 13px; line-height: 1.45; }
        button { background: #0f172a; color: white; border: 0; border-radius: 10px; padding: 10px 14px; cursor: pointer; font-weight: 700; }
        .headerrow { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; }
        @media (max-width: 850px) { .layout { grid-template-columns: 1fr; } }
        @media print { .no-print { display: none; } body { background: white; } .page { padding: 0; } .card, .hero { box-shadow: none; } }
      `}</style>

      <div className="hero">
        <span className="badge">IgG / IgA / IgM</span>
        <span className="badge">Nefelometría</span>
        <span className="badge">0–&lt;18 años</span>
        <h1>Calculadora pediátrica de inmunoglobulinas</h1>
        <p>Clasifica IgG, IgA e IgM como bajo, normal o alto para edad. Muestra Z-score calculado y percentil estimado.</p>
      </div>

      <div className="layout">
        <div className="card no-print">
          <h2>Datos del paciente</h2>
          <div className="row2">
            <div>
              <label>Edad: años</label>
              <input type="number" min="0" max="17" value={years} onChange={(e) => setYears(e.target.value)} />
            </div>
            <div>
              <label>Meses adicionales</label>
              <input type="number" min="0" max="11" value={months} onChange={(e) => setMonths(e.target.value)} />
            </div>
          </div>

          <div className="agebox">
            <div>Edad total</div>
            <div className="big">{ageMonths} meses</div>
            <div>Grupo etario: {ageRow ? ageRow.label : "fuera del rango validado"}</div>
          </div>

          {analytes.map((key) => (
            <div key={key}>
              <label>{key} mg/dL</label>
              <input
                type="number"
                value={values[key]}
                onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
                placeholder={`Ingrese ${key}`}
              />
            </div>
          ))}
        </div>

        <div className="card">
          <div className="headerrow">
            <h2>Resultados</h2>
            <button className="no-print" onClick={exportPDF}>Exportar PDF</button>
          </div>

          {!ageRow ? (
            <div className="note">La edad ingresada está fuera del rango validado de esta versión: 0 a &lt;18 años.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Analito</th>
                  <th className="right">Valor</th>
                  <th className="right">Límite inferior</th>
                  <th className="right">Límite superior</th>
                  <th className="right">Z-score calculado</th>
                  <th className="right">Percentil estimado</th>
                  <th>Interpretación</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.key}>
                    <td><strong>{r.key}</strong></td>
                    <td className="right">{r.value === "" ? "—" : r.value}</td>
                    <td className="right">{fmt(r.low)}</td>
                    <td className="right">{fmt(r.high)}</td>
                    <td className="right">{r.showZPercentile && Number.isFinite(r.z) ? r.z.toFixed(2) : "—"}</td>
                    <td className="right"><strong>{r.showZPercentile ? r.percentile : "—"}</strong></td>
                    <td><span className={classNameForInterpretation(r.interpretation)}>{r.interpretation}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {source && (
            <div className="note">
              <strong>Fuente aplicada:</strong> {source.label}<br />
              <strong>Método:</strong> {source.method}<br />
              <strong>Tipo de dato:</strong> {source.dataType}<br />
              <strong>Z-score:</strong> {source.zMethod}<br />
              <strong>Percentil:</strong> Percentil estimado desde Z-score.<br />
              <strong>Nota neonatal:</strong> en 0–30 días no se muestra Z-score ni percentil para IgA/IgM.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
