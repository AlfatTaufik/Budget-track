import React, { useRef, useState } from 'react';
import { Download, FileJson, Upload } from 'lucide-react';
import { normalizePlan } from '../../store/financePlan';

const DataSection = ({ data, setData }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const applyText = (raw) => {
    try {
      setData(normalizePlan(JSON.parse(raw)));
      setError('');
      setOpen(false);
      return true;
    } catch (e) {
      setError(`JSON tidak valid: ${e.message}`);
      return false;
    }
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nusa-rencana-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!window.confirm('Ganti seluruh data Rencana di browser ini dengan isi file?')) return;
    const raw = await file.text();
    if (!applyText(raw)) setOpen(true);
  };

  return (
    <section className="glass-card plan-card data-section">
      <div className="section-title">06 — Data & privasi</div>
      <p className="plan-sub" style={{ marginTop: 8 }}>
        Semua angka di halaman Rencana ada dalam <b>satu objek JSON</b> yang disimpan <b>hanya di browser ini</b> (localStorage).
        Tidak dikirim ke server dan tidak ada di kode aplikasi, jadi tetap privat walaupun repo dan situsnya publik.
      </p>
      <ul className="plan-tradeoffs">
        <li><b>Kelebihan:</b> privat, tanpa setup database, langsung jalan.</li>
        <li><b>Kekurangan:</b> hanya ada di browser ini; tidak sinkron ke HP/laptop lain dan hilang bila data situs dihapus. Ekspor berkala sebagai cadangan, lalu Impor di perangkat lain.</li>
        <li><b>Alternatif:</b> disimpan di Supabase per akun (privat, sinkron antar perangkat), tapi perlu tabel baru di database.</li>
      </ul>
      <div className="plan-actions">
        <button className="btn btn-ghost plan-small-btn" onClick={() => { setText(JSON.stringify(data, null, 2)); setError(''); setOpen(true); }}>
          <FileJson size={14} /> Edit JSON
        </button>
        <button className="btn btn-ghost plan-small-btn" onClick={exportJson}><Download size={14} /> Ekspor</button>
        <button className="btn btn-ghost plan-small-btn" onClick={() => fileRef.current?.click()}><Upload size={14} /> Impor</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importJson} />
      </div>

      {open && (
        <div className="json-editor">
          <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Data rencana (JSON)" />
          {error && <p className="text-expense plan-sub">{error}</p>}
          <div className="plan-actions">
            <button className="btn btn-primary plan-small-btn" onClick={() => applyText(text)}>Simpan JSON</button>
            <button className="btn btn-ghost plan-small-btn" onClick={() => setOpen(false)}>Batal</button>
          </div>
        </div>
      )}
    </section>
  );
};

export default DataSection;
