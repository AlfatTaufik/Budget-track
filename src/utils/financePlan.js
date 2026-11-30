// Logika murni untuk rencana keuangan: periode setoran, proyeksi, nominal checklist, dan streak.
// Tidak ada nominal pribadi di file ini: semua angka datang dari data rencana di localStorage.

// "2026-12" → nomor bulan absolut, dan sebaliknya
export const monthIndex = (key) => {
  const [y, m] = key.split('-').map(Number);
  return y * 12 + (m - 1);
};
export const monthKey = (index) => `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
export const addMonths = (key, n) => monthKey(monthIndex(key) + n);
export const monthsBetween = (from, to) => {
  const out = [];
  for (let i = monthIndex(from); i <= monthIndex(to); i += 1) out.push(monthKey(i));
  return out;
};

export const formatMonth = (key, style = 'long') => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: style, year: 'numeric' });
};

// Periode rencana yang berlaku untuk bulan tertentu (null jika di luar rencana)
export const planFor = (plan, key) =>
  (plan || []).find((p) => monthIndex(key) >= monthIndex(p.from) && monthIndex(key) <= monthIndex(p.to)) || null;

// Pembagian setoran investasi sesuai rasio, dibulatkan ke rupiah; sisa pembulatan masuk ke pos pertama
export const splitAmount = (amount, split) => {
  const entries = Object.entries(split || {}).filter(([, pct]) => pct > 0);
  const totalPct = entries.reduce((s, [, pct]) => s + pct, 0);
  if (!amount || entries.length === 0 || totalPct <= 0) return [];
  const parts = entries.map(([name, pct]) => ({ name, pct, amount: Math.floor((amount * pct) / totalPct) }));
  parts[0].amount += amount - parts.reduce((s, p) => s + p.amount, 0);
  return parts;
};

// Proyeksi nilai investasi: mulai dari nilai terakhir, tumbuh per bulan, setoran di akhir bulan.
// annualRate 0 = pokok saja.
export const project = ({ startValue, startMonth, endMonth, plan, annualRate }) => {
  const r = Math.pow(1 + annualRate, 1 / 12) - 1;
  let value = startValue;
  let principal = startValue;
  const points = [];
  monthsBetween(addMonths(startMonth, 1), endMonth).forEach((key) => {
    const contribution = planFor(plan, key)?.invest || 0;
    value = value * (1 + r) + contribution;
    principal += contribution;
    points.push({ month: key, value: Math.round(value), principal });
  });
  return { value: Math.round(value), principal, points };
};

// Status dana darurat terhadap target
export const emergencyGap = (fund) => Math.max(0, (fund?.target || 0) - (fund?.balance || 0));

// Teks dan nominal tiap item checklist untuk bulan tertentu
export const describeItem = (item, key, data) => {
  const plan = planFor(data.plan, key);
  const fund = data.emergencyFund || {};
  const gap = emergencyGap(fund);
  switch (item.kind) {
    case 'living':
      return { amount: data.livingCost || 0, hint: 'Saat uang saku masuk' };
    case 'emergency': {
      if (plan?.emergency > 0) return { amount: plan.emergency, hint: 'Setor ke reksa dana pasar uang' };
      if (plan?.emergencyIfBelowTarget) {
        return gap > 0
          ? { amount: gap, hint: 'Hanya karena dana darurat masih di bawah target (nominal = kekurangannya)' }
          : { amount: 0, hint: 'Dana darurat sudah sesuai target — tidak perlu setor' };
      }
      return { amount: 0, hint: plan ? 'Sesuai rencana, bulan ini tidak setor' : 'Di luar periode rencana' };
    }
    case 'invest': {
      const amount = plan?.invest || 0;
      if (!amount) return { amount: 0, hint: plan ? 'Sesuai rencana, bulan ini tidak setor' : 'Di luar periode rencana' };
      const parts = plan.useSplit ? splitAmount(amount, data.portfolio?.split) : [];
      return { amount, parts, hint: parts.length ? null : 'Setor ke portofolio' };
    }
    case 'emergencyCheck':
      if (!(fund.target > 0)) return { amount: 0, hint: 'Target dana darurat belum diatur' };
      return gap > 0
        ? { amount: gap, hint: 'Belum — kekurangan dari target', status: 'below' }
        : { amount: 0, hint: 'Sudah sesuai target', status: 'ok' };
    default:
      return { amount: 0, hint: null };
  }
};

// Bulan dianggap selesai bila semua item yang aktif saat itu dicentang
export const isMonthComplete = (record) => Boolean(record && record.total > 0 && record.done.length >= record.total);

// Streak: jumlah bulan beruntun yang selesai, berakhir di bulan ini (jika selesai) atau bulan lalu
export const streak = (records, currentKey) => {
  let key = isMonthComplete(records?.[currentKey]) ? currentKey : addMonths(currentKey, -1);
  let count = 0;
  while (isMonthComplete(records?.[key])) {
    count += 1;
    key = addMonths(key, -1);
  }
  return count;
};
