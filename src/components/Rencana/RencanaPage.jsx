import React, { useState } from 'react';
import { ListChecks, LineChart } from 'lucide-react';
import { useFinancePlan } from '../../store/financePlan';
import ChecklistSection from './ChecklistSection';
import PortfolioSection from './PortfolioSection';
import DataSection from './DataSection';

const TABS = [
  { id: 'checklist', label: 'Checklist bulanan', icon: ListChecks },
  { id: 'portfolio', label: 'Portofolio & proyeksi', icon: LineChart },
];

const RencanaPage = () => {
  const [data, setData] = useFinancePlan();
  const [tab, setTab] = useState('checklist');
  const isEmpty = data.plan.length === 0 && data.portfolio.history.length === 0;

  return (
    <div className="page">
      <div className="plan-tabs" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {isEmpty && (
        <div className="plan-notice">
          <b>Belum ada data rencana di browser ini.</b> Buka “Portofolio & proyeksi” → bagian Data, lalu Impor file JSON
          rencana Anda atau isi lewat Edit JSON.
        </div>
      )}

      {tab === 'checklist' ? (
        <ChecklistSection data={data} setData={setData} />
      ) : (
        <>
          <PortfolioSection data={data} setData={setData} />
          <DataSection data={data} setData={setData} />
        </>
      )}
    </div>
  );
};

export default RencanaPage;
