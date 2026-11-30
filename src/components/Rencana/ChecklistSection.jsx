import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { formatIDR } from '../../utils/formatters';
import { DEFAULT_CHECKLIST } from '../../store/financePlan';
import {
  addMonths, describeItem, formatMonth, isMonthComplete, monthIndex, monthsBetween, streak,
} from '../../utils/financePlan';

const thisMonthKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const ChecklistSection = ({ data, setData }) => {
  const currentKey = thisMonthKey();
  const [viewKey, setViewKey] = useState(currentKey);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [newText, setNewText] = useState('');

  const { items, months } = data.checklist;
  const ids = items.map((i) => i.id);
  const done = (months[viewKey]?.done || []).filter((id) => ids.includes(id));
  const isCurrent = viewKey === currentKey;

  const writeChecklist = (fn) => setData((d) => ({ ...d, checklist: fn(d.checklist) }));

  // Simpan centang; total = jumlah item aktif saat itu, dipakai untuk riwayat dan streak
  const toggle = (id) => writeChecklist((c) => {
    const activeIds = c.items.map((i) => i.id);
    const prev = (c.months[viewKey]?.done || []).filter((x) => activeIds.includes(x));
    const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    return { ...c, months: { ...c.months, [viewKey]: { done: next, total: activeIds.length } } };
  });

  // Mengubah daftar item ikut memperbarui total bulan berjalan
  const setItems = (nextItems) => writeChecklist((c) => {
    const activeIds = nextItems.map((i) => i.id);
    const cur = c.months[currentKey];
    const nextMonths = cur
      ? { ...c.months, [currentKey]: { done: cur.done.filter((x) => activeIds.includes(x)), total: activeIds.length } }
      : c.months;
    return { ...c, items: nextItems, months: nextMonths };
  });

  const addItem = (e) => {
    e.preventDefault();
    const text = newText.trim();
    if (!text) return;
    setItems([...items, { id: `custom-${Date.now()}`, kind: 'custom', text }]);
    setNewText('');
  };
  const saveEdit = (e) => {
    e.preventDefault();
    const text = editText.trim();
    if (text) setItems(items.map((i) => (i.id === editingId ? { ...i, text } : i)));
    setEditingId(null);
  };
  const removeItem = (item) => {
    if (window.confirm(`Hapus item "${item.text}" dari checklist?`)) setItems(items.filter((i) => i.id !== item.id));
  };
  const restoreDefaults = () => {
    if (window.confirm('Kembalikan 6 item bawaan? Item tambahan Anda tetap ada.')) {
      const custom = items.filter((i) => !DEFAULT_CHECKLIST.some((d) => d.id === i.id));
      setItems([...DEFAULT_CHECKLIST, ...custom]);
    }
  };

  // Riwayat: dari bulan pertama yang tercatat (maks. 12 bulan terakhir) sampai bulan ini
  const recorded = Object.keys(months).filter((k) => monthIndex(k) <= monthIndex(currentKey)).sort();
  const oldestShown = addMonths(currentKey, -11);
  const firstKey = recorded.length
    ? (monthIndex(recorded[0]) > monthIndex(oldestShown) ? recorded[0] : oldestShown)
    : currentKey;
  const historyKeys = monthsBetween(firstKey, currentKey).reverse();
  const currentStreak = streak(months, currentKey);
  const completedTotal = recorded.filter((k) => isMonthComplete(months[k])).length;
  const pct = items.length ? Math.round((done.length / items.length) * 100) : 0;

  return (
    <div className="rencana-grid">
      {/* 01: progress bulan ini */}
      <section className="poster poster-ink">
        <div className="month-nav">
          <button className="square-btn month-nav__btn" onClick={() => setViewKey(addMonths(viewKey, -1))} aria-label="Bulan sebelumnya">
            <ChevronLeft size={16} />
          </button>
          <div>
            <div className="kicker">01 — {isCurrent ? 'Bulan ini' : 'Bulan lalu'}</div>
            <div className="rule" style={{ color: 'var(--red)' }} />
          </div>
          <button className="square-btn month-nav__btn" onClick={() => setViewKey(addMonths(viewKey, 1))} disabled={isCurrent} aria-label="Bulan berikutnya">
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="plan-month">{formatMonth(viewKey)}</div>
        <div className="hero-amount" aria-label={`${done.length} dari ${items.length} selesai`}>
          {done.length}<span className="hero-currency">/{items.length}</span>
        </div>
        <div className="plan-meter" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
        <div className="kicker" style={{ marginTop: 10, color: 'var(--concrete)' }}>
          {pct === 100 ? 'Tuntas bulan ini' : `${items.length - done.length} item lagi`}
        </div>
      </section>

      {/* 02: streak & riwayat */}
      <section className="poster poster-red">
        <div className="kicker">02 — Streak</div>
        <div className="rule" />
        <div className="hero-amount streak-amount">
          {currentStreak}<span className="hero-currency">bulan</span>
        </div>
        <div className="kicker">beruntun tuntas · total {completedTotal} bulan</div>

        <ul className="month-history">
          {historyKeys.map((k) => {
            const rec = months[k];
            const complete = isMonthComplete(rec);
            const partial = !complete && rec?.done.length > 0;
            return (
              <li key={k}>
                <button className={k === viewKey ? 'is-viewing' : ''} onClick={() => setViewKey(k)}>
                  <span className={`month-history__box ${complete ? 'is-complete' : partial ? 'is-partial' : ''}`} aria-hidden="true">
                    {complete && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span>{formatMonth(k)}</span>
                  <span className="month-history__count">
                    {complete ? 'Tuntas' : rec ? `${rec.done.length}/${rec.total}` : '—'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 03: daftar item */}
      <section className="glass-card plan-card span-2">
        <div className="flex-between" style={{ marginBottom: 6 }}>
          <div className="section-title">03 — Tabungan wajib · {formatMonth(viewKey)}</div>
          <button className="btn btn-ghost plan-small-btn" onClick={restoreDefaults}><RotateCcw size={13} /> Item bawaan</button>
        </div>

        <ul className="checklist">
          {items.map((item, idx) => {
            const info = describeItem(item, viewKey, data);
            const checked = done.includes(item.id);
            return (
              <li key={item.id} className={`checklist__row ${checked ? 'is-done' : ''}`}>
                <button className="checklist__box" onClick={() => toggle(item.id)} role="checkbox" aria-checked={checked} aria-label={item.text}>
                  {checked && <Check size={16} strokeWidth={3} />}
                </button>
                <span className="checklist__num" aria-hidden="true">{String(idx + 1).padStart(2, '0')}</span>
                {editingId === item.id ? (
                  <form className="checklist__body plan-inline" onSubmit={saveEdit}>
                    <input type="text" value={editText} onChange={(e) => setEditText(e.target.value)} autoFocus aria-label="Teks item" />
                    <button type="submit" className="btn btn-primary plan-small-btn">Simpan</button>
                    <button type="button" className="square-btn" onClick={() => setEditingId(null)} aria-label="Batal"><X size={14} /></button>
                  </form>
                ) : (
                  <div className="checklist__body">
                    <strong>{item.text}</strong>
                    {(info.amount > 0 || info.hint || info.parts?.length > 0) && (
                      <span className="checklist__meta">
                        {info.amount > 0 && (
                          <span className={`amount checklist__amount ${info.status === 'below' ? 'text-expense' : ''}`}>{formatIDR(info.amount)}</span>
                        )}
                        {info.parts?.length > 0 && <span>{info.parts.map((p) => `${p.name} ${formatIDR(p.amount)} (${p.pct}%)`).join(' · ')}</span>}
                        {info.hint && <span>{info.status === 'ok' ? '✓ ' : ''}{info.hint}</span>}
                      </span>
                    )}
                  </div>
                )}
                {editingId !== item.id && (
                  <div className="checklist__actions">
                    <button className="plan-icon-btn" onClick={() => { setEditingId(item.id); setEditText(item.text); }} aria-label={`Ubah ${item.text}`}><Pencil size={13} /></button>
                    <button className="plan-icon-btn plan-icon-btn--danger" onClick={() => removeItem(item)} aria-label={`Hapus ${item.text}`}><Trash2 size={13} /></button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <form className="plan-inline" onSubmit={addItem} style={{ marginTop: 14 }}>
          <input type="text" placeholder="Tambah item, cth: Bayar kas kelas" value={newText} onChange={(e) => setNewText(e.target.value)} aria-label="Item baru" />
          <button type="submit" className="btn btn-ghost plan-small-btn" disabled={!newText.trim()}><Plus size={14} /> Tambah</button>
        </form>
      </section>
    </div>
  );
};

export default ChecklistSection;
