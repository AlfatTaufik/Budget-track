import { useEffect, useState } from 'react';

// Satu objek data untuk halaman Rencana: portofolio, rencana setoran, dana darurat, dan checklist bulanan.
// Disimpan HANYA di localStorage browser, tidak di Supabase dan tidak di repo (repo ini publik).
// Edit lewat Rencana → Data (Edit JSON / Impor / Ekspor).

const STORAGE_KEY = 'nusa-track:rencana:v1';

export const DEFAULT_CHECKLIST = [
  { id: 'living', kind: 'living', text: 'Sisihkan biaya hidup saat uang saku masuk' },
  { id: 'emergency', kind: 'emergency', text: 'Setor dana darurat ke reksa dana pasar uang' },
  { id: 'invest', kind: 'invest', text: 'Setor investasi bulan ini' },
  { id: 'portfolio', kind: 'portfolio', text: 'Update nilai portofolio terbaru dari broker ke aplikasi' },
  { id: 'bigExpense', kind: 'bigExpense', text: 'Catat pengeluaran besar/mendesak bulan ini (jika ada)' },
  { id: 'emergencyCheck', kind: 'emergencyCheck', text: 'Cek: dana darurat sudah sesuai target?' },
];

export const EMPTY_PLAN = {
  version: 1,
  livingCost: 0,
  portfolio: {
    broker: '',
    holdings: [],            // [{ symbol, units, note }]
    history: [],             // [{ date: 'YYYY-MM-DD', value }]
    events: [],              // [{ date, text }]
    split: { 'S&P 500': 50, QQQ: 50 },
  },
  emergencyFund: { balance: 0, target: 0, targetMonth: '', longTermMin: 0, longTermMax: 0, where: '' },
  plan: [],                  // [{ from, to, invest, emergency, emergencyIfBelowTarget, useSplit, note }]
  projection: { endMonth: '', rates: [0, 0.08, 0.12] },
  checklist: { items: DEFAULT_CHECKLIST, months: {} }, // months: { 'YYYY-MM': { done: [ids], total } }
};

// Lengkapi field yang hilang supaya data lama atau editan manual tidak membuat halaman error
export const normalizePlan = (raw) => {
  const d = raw && typeof raw === 'object' ? raw : {};
  return {
    ...EMPTY_PLAN,
    ...d,
    portfolio: { ...EMPTY_PLAN.portfolio, ...(d.portfolio || {}) },
    emergencyFund: { ...EMPTY_PLAN.emergencyFund, ...(d.emergencyFund || {}) },
    projection: { ...EMPTY_PLAN.projection, ...(d.projection || {}) },
    plan: Array.isArray(d.plan) ? d.plan : [],
    checklist: {
      items: Array.isArray(d.checklist?.items) ? d.checklist.items : DEFAULT_CHECKLIST,
      months: d.checklist?.months && typeof d.checklist.months === 'object' ? d.checklist.months : {},
    },
  };
};

export const loadPlan = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) return normalizePlan(saved);
  } catch {
    // data rusak → mulai dari kosong
  }
  return normalizePlan(null);
};

export const savePlan = (data) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage penuh/diblokir: halaman tetap jalan, perubahan hilang saat refresh
  }
};

// Dipakai oleh satu halaman saja (Rencana), jadi state lokal + simpan otomatis sudah cukup
export const useFinancePlan = () => {
  const [data, setData] = useState(loadPlan);
  useEffect(() => { savePlan(data); }, [data]);
  return [data, setData];
};
