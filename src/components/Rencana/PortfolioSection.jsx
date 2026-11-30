import React, { useMemo, useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import useStore from '../../store/useStore';
import { formatDate, formatDateShort, formatIDR } from '../../utils/formatters';
import { emergencyGap, formatMonth, planFor, project, splitAmount } from '../../utils/financePlan';

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const digitsOnly = (s) => Number(String(s).replace(/\D/g, '')) || 0;
const groupDigits = (n) => (n ? new Intl.NumberFormat('id-ID').format(n) : '');
// Hanya untuk sumbu grafik yang sempit; angka lain selalu rupiah penuh
const axisJt = (v) => `${(v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
const rateLabel = (r) => (r === 0 ? 'Pokok saja' : `Skenario ${Math.round(r * 100)}%/thn`);

const PortfolioSection = ({ data, setData }) => {
  const investments = useStore((s) => s.investments) || [];
  const updateInvestment = useStore((s) => s.updateInvestment);
  const { portfolio, emergencyFund, plan, projection } = data;

  const history = useMemo(() => [...portfolio.history].sort((a, b) => a.date.localeCompare(b.date)), [portfolio.history]);
  const latest = history[history.length - 1] || null;

  // ── Catat nilai portofolio ──
  const [entryValue, setEntryValue] = useState(0);
  const [entryDate, setEntryDate] = useState(todayISO());
  const [syncTo, setSyncTo] = useState(
    () => investments.find((i) => /qqq|etf|xtb|s&p/i.test(`${i.name} ${i.type}`))?.id || ''
  );

  const addSnapshot = (e) => {
    e.preventDefault();
    if (entryValue <= 0 || !entryDate) return;
    setData((d) => ({
      ...d,
      portfolio: {
        ...d.portfolio,
        // satu catatan per tanggal: tanggal yang sama ditimpa
        history: [...d.portfolio.history.filter((h) => h.date !== entryDate), { date: entryDate, value: entryValue }],
      },
    }));
    // Hanya bila catatan ini yang terbaru, nilai investasi di Beranda/Analitik ikut disamakan
    if (syncTo && (!latest || entryDate >= latest.date)) updateInvestment(syncTo, entryValue);
    setEntryValue(0);
  };
  const removeSnapshot = (date) => {
    if (!window.confirm(`Hapus catatan nilai ${formatDate(date)}?`)) return;
    setData((d) => ({ ...d, portfolio: { ...d.portfolio, history: d.portfolio.history.filter((h) => h.date !== date) } }));
  };

  // ── Dana darurat ──
  const gap = emergencyGap(emergencyFund);
  const fundPct = emergencyFund.target > 0 ? Math.min(100, (emergencyFund.balance / emergencyFund.target) * 100) : 0;
  const [editingFund, setEditingFund] = useState(false);
  const [fundInput, setFundInput] = useState(0);
  const saveFund = (e) => {
    e.preventDefault();
    setData((d) => ({ ...d, emergencyFund: { ...d.emergencyFund, balance: fundInput } }));
    setEditingFund(false);
  };

  // ── Rasio dua tujuan investasi (default S&P 500 / QQQ) ──
  const splitNames = Object.keys(portfolio.split || {});
  const firstPct = splitNames.length === 2 ? portfolio.split[splitNames[0]] : 50;
  const setRatio = (pct) => setData((d) => ({
    ...d, portfolio: { ...d.portfolio, split: { [splitNames[0]]: pct, [splitNames[1]]: 100 - pct } },
  }));

  // ── Proyeksi dari nilai terakhir + rencana ──
  const projections = latest && projection.endMonth
    ? projection.rates.map((rate) => ({
        rate,
        ...project({ startValue: latest.value, startMonth: latest.date.slice(0, 7), endMonth: projection.endMonth, plan, annualRate: rate }),
      }))
    : [];
  const currentPlan = planFor(plan, todayISO().slice(0, 7));
  const chartData = history.map((h) => ({ label: formatDateShort(h.date), value: h.value }));

  return (
    <div className="rencana-grid">
      {/* 01: nilai portofolio */}
      <section className="poster poster-ink">
        <div className="kicker">01 — Portofolio{portfolio.broker ? ` · via ${portfolio.broker}` : ''}</div>
        <div className="rule" style={{ color: 'var(--red)' }} />
        <div className="hero-amount">
          <span className="hero-currency">Rp</span>
          {new Intl.NumberFormat('id-ID').format(latest?.value || 0)}
        </div>
        <div className="plan-facts">
          <div><span className="kicker">Per tanggal</span><b>{latest ? formatDate(latest.date) : '—'}</b></div>
          {portfolio.holdings.map((h) => (
            <div key={h.symbol}><span className="kicker">{h.symbol}</span><b>{String(h.units).replace('.', ',')} unit</b></div>
          ))}
        </div>

        <form className="snapshot-form" onSubmit={addSnapshot}>
          <div className="kicker">Catat nilai terbaru</div>
          <div className="snapshot-form__row">
            <input inputMode="numeric" placeholder="Nilai (Rp)" value={groupDigits(entryValue)}
                   onChange={(e) => setEntryValue(digitsOnly(e.target.value))} aria-label="Nilai portofolio dalam rupiah" />
            <input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} aria-label="Tanggal" required />
          </div>
          {investments.length > 0 && (
            <label className="snapshot-form__sync">
              <span className="kicker">Samakan juga nilai investasi di Beranda</span>
              <select value={syncTo} onChange={(e) => setSyncTo(e.target.value)}>
                <option value="">Jangan</option>
                {investments.map((i) => <option key={i.id} value={i.id}>{i.name} ({formatIDR(i.amount)})</option>)}
              </select>
            </label>
          )}
          <button type="submit" className="btn btn-primary snapshot-form__save" disabled={entryValue <= 0}>
            <Plus size={15} /> Simpan nilai
          </button>
        </form>
      </section>

      {/* 02: riwayat nilai */}
      <section className="glass-card plan-card">
        <div className="section-title">02 — Riwayat nilai</div>
        {chartData.length >= 2 ? (
          <div className="history-chart">
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData} margin={{ top: 12, right: 6, left: 0, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fill: '#52504C', fontSize: 11 }} axisLine={{ stroke: '#0E0E0E', strokeWidth: 2 }} tickLine={false} />
                <YAxis tickFormatter={axisJt} tick={{ fill: '#52504C', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
                <Tooltip formatter={(v) => formatIDR(v)} contentStyle={{ background: '#F4F1E8', border: '2px solid #0E0E0E', borderRadius: 0 }} />
                <Area type="linear" dataKey="value" stroke="#0E0E0E" strokeWidth={2.5} fill="#A8A39A" fillOpacity={0.35} dot={{ r: 3, fill: '#0E0E0E' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="plan-empty">Grafik muncul setelah ada dua catatan nilai. Catat nilai dari broker tiap bulan.</p>
        )}
        {history.length > 0 && (
          <table className="history-table">
            <thead><tr><th>Tanggal</th><th>Nilai</th><th>Perubahan</th><th aria-label="Aksi" /></tr></thead>
            <tbody>
              {[...history].reverse().map((h, i, arr) => {
                const prev = arr[i + 1];
                const diff = prev ? h.value - prev.value : null;
                return (
                  <tr key={h.date}>
                    <td>{formatDate(h.date)}</td>
                    <td className="amount">{formatIDR(h.value)}</td>
                    <td className={diff != null && diff < 0 ? 'text-expense' : ''}>
                      {diff == null ? '—' : `${diff >= 0 ? '+' : '−'}${formatIDR(Math.abs(diff))}`}
                    </td>
                    <td>
                      <button className="plan-icon-btn plan-icon-btn--danger" onClick={() => removeSnapshot(h.date)} aria-label={`Hapus catatan ${formatDate(h.date)}`}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* 03: dana darurat */}
      <section className="glass-card plan-card">
        <div className="section-title">03 — Dana darurat{emergencyFund.where ? ` · ${emergencyFund.where}` : ''}</div>
        <div className="amount plan-big">{formatIDR(emergencyFund.balance)}</div>
        <div className="text-secondary plan-sub">dari target {formatIDR(emergencyFund.target)}</div>
        <div className="progress-bar" style={{ margin: '12px 0 8px' }}>
          <div className="progress-fill" style={{ width: `${fundPct}%`, backgroundColor: 'var(--ink)' }} />
        </div>
        <p className="plan-sub">
          {gap > 0 ? <>Kurang <b className="text-expense">{formatIDR(gap)}</b></> : <b>✓ Target tercapai</b>}
          {emergencyFund.targetMonth && <> · target {formatMonth(emergencyFund.targetMonth)}</>}
          {emergencyFund.longTermMax > 0 && <> · jangka panjang {formatIDR(emergencyFund.longTermMin)}–{formatIDR(emergencyFund.longTermMax)}</>}
        </p>
        {editingFund ? (
          <form className="plan-inline" onSubmit={saveFund} style={{ marginTop: 12 }}>
            <input inputMode="numeric" value={groupDigits(fundInput)} onChange={(e) => setFundInput(digitsOnly(e.target.value))} aria-label="Saldo dana darurat" autoFocus />
            <button type="submit" className="btn btn-primary plan-small-btn">Simpan</button>
            <button type="button" className="btn btn-ghost plan-small-btn" onClick={() => setEditingFund(false)}>Batal</button>
          </form>
        ) : (
          <button className="btn btn-ghost plan-small-btn" style={{ marginTop: 12 }} onClick={() => { setFundInput(emergencyFund.balance); setEditingFund(true); }}>
            <Pencil size={13} /> Ubah saldo
          </button>
        )}

        {portfolio.events.length > 0 && (
          <>
            <div className="section-title" style={{ marginTop: 22 }}>Catatan penting</div>
            <ul className="plan-events">
              {[...portfolio.events].sort((a, b) => b.date.localeCompare(a.date)).map((ev, i) => (
                <li key={`${ev.date}-${i}`}><span className="kicker">{formatDate(ev.date)}</span>{ev.text}</li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* 04: rencana setoran */}
      <section className="glass-card plan-card">
        <div className="section-title">04 — Rencana setoran</div>
        {plan.length === 0 ? (
          <p className="plan-empty">Belum ada rencana. Isi lewat bagian Data di bawah (Edit JSON atau Impor).</p>
        ) : (
          <ul className="plan-list">
            {plan.map((p) => {
              const active = currentPlan === p;
              const parts = p.useSplit ? splitAmount(p.invest, portfolio.split) : [];
              const none = p.invest === 0 && p.emergency === 0 && !p.emergencyIfBelowTarget;
              return (
                <li key={`${p.from}-${p.to}`} className={active ? 'is-active' : ''}>
                  <div className="plan-list__when">
                    {p.from === p.to ? formatMonth(p.from) : `${formatMonth(p.from, 'short')} – ${formatMonth(p.to, 'short')}`}
                    {active && <span className="plan-now">Sekarang</span>}
                  </div>
                  <div className="plan-list__what">
                    {none ? <span>Tidak setor</span> : (
                      <>
                        {p.invest > 0 && <span>Investasi <b className="amount">{formatIDR(p.invest)}</b>/bln</span>}
                        {p.emergency > 0 && <span>Dana darurat <b className="amount">{formatIDR(p.emergency)}</b>/bln</span>}
                        {p.emergencyIfBelowTarget && <span>Dana darurat hanya jika di bawah target</span>}
                        {parts.length > 0 && <span className="text-secondary">{parts.map((x) => `${x.name} ${formatIDR(x.amount)}`).join(' · ')}</span>}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {splitNames.length === 2 && (
          <div className="ratio">
            <div className="flex-between">
              <span className="kicker">{splitNames[0]} <b className="amount ratio__pct">{firstPct}%</b></span>
              <span className="kicker"><b className="amount ratio__pct">{100 - firstPct}%</b> {splitNames[1]}</span>
            </div>
            <input type="range" min="0" max="100" step="5" value={firstPct}
                   onChange={(e) => setRatio(Number(e.target.value))} aria-label={`Rasio ${splitNames[0]} dan ${splitNames[1]}`} />
          </div>
        )}
      </section>

      {/* 05: proyeksi */}
      {projections.length > 0 && (
        <section className="poster poster-paper span-2 projection-block">
          <div className="kicker">05 — Proyeksi {formatMonth(projection.endMonth)}</div>
          <div className="rule" style={{ color: 'var(--red)' }} />
          <div className="projection">
            {projections.map((p) => (
              <div key={p.rate} className={`projection__cell ${p.rate === 0 ? 'is-base' : ''}`}>
                <span className="kicker">{rateLabel(p.rate)}</span>
                <span className="amount projection__value">{formatIDR(p.value)}</span>
              </div>
            ))}
          </div>
          <p className="disclaimer">
            <b>ILUSTRASI, BUKAN JAMINAN.</b> Hitungan dari nilai {formatDate(latest.date)} ditambah rencana setoran,
            dengan imbal hasil tetap. Nilai investasi bisa naik atau turun, termasuk di bawah total pokok.
          </p>
        </section>
      )}
    </div>
  );
};

export default PortfolioSection;
