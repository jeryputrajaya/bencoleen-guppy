import { useMemo } from 'react';
import { FileDown } from 'lucide-react';
import { rupiah, exportCSV } from '../../utils/storage';
import { strainSales, monthlyCashflow } from '../../utils/finance';
import { btn2, card } from '../ui';
import CatBars from './CatBars';

// Tab Laporan: laba rugi, penjualan per strain, arus kas bulanan
export default function ReportsTab({ per, from, to, byCat, income, expense, orders, all }) {
  const strainRows = useMemo(() => strainSales(orders, from, to), [orders, from, to]);
  const monthly = useMemo(() => monthlyCashflow(all), [all]);

  return (
    <>
      <div className={card}>
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-semibold">Laporan Laba Rugi (basis kas)</h3>
          <span className="text-xs text-slate-500">{per === 'semua' ? 'Semua periode' : `${from} s/d ${to}`}</span>
        </div>
        <div className="text-sm font-semibold text-teal-700 mb-1">Pendapatan</div>
        <CatBars rows={byCat('in')} color="bg-teal-500" />
        <div className="flex justify-between font-bold border-t pt-1 mb-3">
          <span>Total pendapatan</span>
          <span>{rupiah(income)}</span>
        </div>
        <div className="text-sm font-semibold text-orange-700 mb-1">Beban</div>
        <CatBars rows={byCat('out')} color="bg-orange-400" />
        <div className="flex justify-between font-bold border-t pt-1 mb-3">
          <span>Total beban</span>
          <span>{rupiah(expense)}</span>
        </div>
        <div
          className={`flex justify-between font-bold text-lg border-t-2 pt-2 ${income - expense < 0 ? 'text-red-600' : 'text-teal-700'}`}
        >
          <span>Laba bersih</span>
          <span>{rupiah(income - expense)}</span>
        </div>
        <div className="text-xs text-slate-500 mt-1">
          Margin bersih: {income ? Math.round(((income - expense) / income) * 100) : 0}%
        </div>
      </div>
      <div className={card}>
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-semibold">Penjualan & margin per strain</h3>
          <button className={btn2} onClick={() => exportCSV('laporan-per-strain', strainRows)}>
            <FileDown size={14} />
            CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b">
                <th className="py-1">Strain</th>
                <th>Pasang</th>
                <th>Omzet</th>
                <th>HPP</th>
                <th>Laba kotor</th>
                <th>Margin</th>
              </tr>
            </thead>
            <tbody>
              {strainRows.map((r) => (
                <tr key={r.Strain} className="border-b">
                  <td className="py-1">{r.Strain}</td>
                  <td>{r.Terjual_pasang}</td>
                  <td>{rupiah(r.Omzet)}</td>
                  <td>{rupiah(r.HPP)}</td>
                  <td>{rupiah(r.Laba_kotor)}</td>
                  <td>{r.Margin_persen}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!strainRows.length && (
          <p className="text-sm text-slate-500 mt-2">
            Belum ada pesanan lunas pada periode ini. Isi HPP per pasang di menu Katalog agar margin terhitung.
          </p>
        )}
      </div>
      <div className={card}>
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-semibold">Arus kas bulanan</h3>
          <button className={btn2} onClick={() => exportCSV('arus-kas-bulanan', monthly)}>
            <FileDown size={14} />
            CSV
          </button>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b">
              <th className="py-1">Bulan</th>
              <th>Masuk</th>
              <th>Keluar</th>
              <th>Netto</th>
            </tr>
          </thead>
          <tbody>
            {monthly.map((r) => (
              <tr key={r.Bulan} className="border-b">
                <td className="py-1">{r.Bulan}</td>
                <td>{rupiah(r.Masuk)}</td>
                <td>{rupiah(r.Keluar)}</td>
                <td className={r.Netto < 0 ? 'text-red-600' : ''}>{rupiah(r.Netto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
