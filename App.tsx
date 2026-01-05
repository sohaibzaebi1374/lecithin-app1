import React, { useState, useEffect, useRef } from 'react';
import { Site, ExpanderState, LineMode, PredictionInputs } from './types';
import { parseExcelFile, parseExcelFromUrl, calculateLecithin } from './services/excelService';

// Bundled Chart.js (offline-safe)
import Chart from 'chart.js/auto';

const App: React.FC = () => {
  const [excelData, setExcelData] = useState<Record<string, any[][]> | null>(null);
  const [inputs, setInputs] = useState<PredictionInputs>({
    site: Site.Semnan,
    ffa: 1.0,
    oilTonnage: 100,
    actualHours: 24,
    expander: ExpanderState.Exists,
    lineMode: LineMode.Normal
  });
  const [result, setResult] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const chartRef = useRef<HTMLCanvasElement>(null);
  const chartInstance = useRef<any>(null);

  // Load embedded Excel on startup (APK offline)
  useEffect(() => {
    let isMounted = true;
    (async () => {
      setIsProcessing(true);
      setError(null);
      try {
        // Use relative path so it works in Capacitor WebView and on the web
        const data = await parseExcelFromUrl('assets/Predictor.xlsx');
        if (isMounted) setExcelData(data);
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || 'خطا در بارگذاری فایل داخلی اکسل.');
        }
      } finally {
        if (isMounted) setIsProcessing(false);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  // Optional: allow user to override by uploading a different Excel file
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    try {
      const data = await parseExcelFile(file);
      setExcelData(data);
    } catch (err) {
      setError('خطا در خواندن فایل اکسل. لطفا فایل معتبری انتخاب کنید.');
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  // Auto-load embedded Excel on first load (no user upload needed)
  useEffect(() => {
    if (excelData) return;
    setIsProcessing(true);
    setError(null);
    loadEmbeddedExcel('./assets/Predictor.xlsx')
      .then((data) => setExcelData(data))
      .catch((err) => {
        setError('خطا در بارگذاری فایل اکسل داخلی. لطفاً با پشتیبانی تماس بگیرید.');
        console.error(err);
      })
      .finally(() => setIsProcessing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  };

  const updateInput = (key: keyof PredictionInputs, value: any) => {
    setInputs(prev => ({ ...prev, [key]: value }));
  };

  // Main Calculation Effect
  useEffect(() => {
    if (excelData) {
      try {
        const calcResult = calculateLecithin(inputs, excelData);
        setResult(calcResult);
      } catch (err: any) {
        setError(err.message);
      }
    }
  }, [inputs, excelData]);

  // Chart Rendering Effect
  useEffect(() => {
    if (excelData && chartRef.current) {
      const ffaRange = [];
      const dataPoints = [];
      
      // Generate FFA points from 0.1 to 4.0
      for (let f = 0.1; f <= 4.0; f += 0.2) {
        const ffaVal = parseFloat(f.toFixed(1));
        ffaRange.push(ffaVal);
        const pointResult = calculateLecithin({ ...inputs, ffa: ffaVal }, excelData);
        dataPoints.push(pointResult);
      }

      const ctx = chartRef.current.getContext('2d');
      if (ctx) {
        if (chartInstance.current) {
          chartInstance.current.destroy();
        }

        chartInstance.current = new Chart(ctx, {
          type: 'line',
          data: {
            labels: ffaRange,
            datasets: [{
              label: 'تولید پیش‌بینی شده (بشکه)',
              data: dataPoints,
              borderColor: '#1e3a8a',
              backgroundColor: 'rgba(30, 58, 138, 0.1)',
              borderWidth: 3,
              tension: 0.4,
              fill: true,
              pointRadius: 0,
              pointHoverRadius: 6,
              pointHitRadius: 10,
              pointBackgroundColor: '#1e3a8a',
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
              intersect: false,
              mode: 'index',
            },
            plugins: {
              legend: {
                display: false
              },
              tooltip: {
                rtl: true,
                bodyFont: { family: 'Vazirmatn' },
                titleFont: { family: 'Vazirmatn' },
                callbacks: {
                  label: function(context: any) {
                    return `تولید: ${context.parsed.y.toFixed(2)} بشکه`;
                  },
                  title: function(context: any) {
                    return `FFA: ${context[0].label}`;
                  }
                }
              }
            },
            scales: {
              x: {
                title: {
                  display: true,
                  text: 'FFA (اسیدیته)',
                  font: { family: 'Vazirmatn', weight: 'bold' }
                },
                grid: { display: false }
              },
              y: {
                beginAtZero: true,
                title: {
                  display: true,
                  text: 'تولید لسیتین (بشکه)',
                  font: { family: 'Vazirmatn', weight: 'bold' }
                }
              }
            }
          }
        });
      }
    }
  }, [inputs, excelData]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center p-4 md:p-8">
      <header className="w-full max-w-4xl mb-8 text-center">
        <h1 className="text-4xl font-extrabold text-blue-900 mb-2">محاسبه‌گر تولید لسیتین</h1>
        <p className="text-slate-500 font-medium text-lg italic">موتور پیش‌بینی ۳ بعدی اختصاصی MonoGrid</p>
      </header>

      <main className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Left Column: Controls */}
        <div className="space-y-6">
          <section className="bg-white rounded-2xl shadow-lg p-6 border border-slate-200">
            <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-3">
              <span className="bg-blue-600 text-white w-8 h-8 flex items-center justify-center rounded-full text-sm">۱</span>
              بارگذاری دیتابیس
            </h2>
            <div className="flex items-center justify-center w-full">
              <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${excelData ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-300 hover:bg-blue-50 hover:border-blue-400'}`}>
                <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center">
                  <svg className={`w-10 h-10 mb-3 ${excelData ? 'text-emerald-500' : 'text-slate-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className={`mb-1 text-sm font-bold ${excelData ? 'text-emerald-700' : 'text-slate-600'}`}>
                    {excelData ? 'دیتابیس مهندسی بارگذاری شد' : 'در حال بارگذاری دیتابیس مهندسی...'}
                  </p>
                  <p className="text-xs text-slate-400">فرمت‌های مجاز: XLSX, XLS</p>
                </div>
                <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} />
              </label>
            </div>
            {error && <p className="mt-3 text-red-600 text-sm font-bold bg-red-50 p-2 rounded border border-red-100">{error}</p>}
          </section>

          <section className="bg-white rounded-2xl shadow-lg p-6 border border-slate-200 space-y-5">
            <h2 className="text-xl font-bold text-slate-800 mb-2 flex items-center gap-3">
              <span className="bg-blue-600 text-white w-8 h-8 flex items-center justify-center rounded-full text-sm">۲</span>
              تنظیمات ورودی
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">سایت</label>
                <select 
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none text-sm transition-all"
                  value={inputs.site}
                  onChange={(e) => updateInput('site', e.target.value as Site)}
                >
                  <option value={Site.Semnan}>سمنان (Semnan)</option>
                  <option value={Site.Kermanshah}>کرمانشاه (Kermanshah)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">FFA (اسیدیته)</label>
                <input 
                  type="number" 
                  step="0.01"
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none text-sm transition-all"
                  value={inputs.ffa}
                  onChange={(e) => updateInput('ffa', parseFloat(e.target.value) || 0)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">تناژ روغن (Ton)</label>
                <input 
                  type="number" 
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none text-sm transition-all"
                  value={inputs.oilTonnage}
                  onChange={(e) => updateInput('oilTonnage', parseFloat(e.target.value) || 0)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">ساعات کارکرد واقعی (h)</label>
                <input 
                  type="number" 
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none text-sm transition-all"
                  value={inputs.actualHours}
                  onChange={(e) => updateInput('actualHours', parseFloat(e.target.value) || 0)}
                />
              </div>

              {inputs.site === Site.Kermanshah && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">وضعیت اکسپندر</label>
                    <select 
                      className="w-full p-3 bg-blue-50 border border-blue-100 rounded-xl focus:ring-4 focus:ring-blue-200 outline-none text-sm transition-all"
                      value={inputs.expander}
                      onChange={(e) => updateInput('expander', e.target.value as ExpanderState)}
                    >
                      <option value={ExpanderState.Exists}>دارد (Exists)</option>
                      <option value={ExpanderState.DoesNotExist}>ندارد (DoesNotExist)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">حالت خط تولید</label>
                    <select 
                      className="w-full p-3 bg-blue-50 border border-blue-100 rounded-xl focus:ring-4 focus:ring-blue-200 outline-none text-sm transition-all"
                      value={inputs.lineMode}
                      onChange={(e) => updateInput('lineMode', e.target.value as LineMode)}
                    >
                      <option value={LineMode.Normal}>عادی (Normal)</option>
                      <option value={LineMode.CanolaSoya}>کلزا-سویا (Canola–Soya)</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Results & Visualization */}
        <div className="space-y-6">
          <section className="bg-gradient-to-br from-blue-900 to-slate-900 rounded-3xl shadow-2xl p-8 text-white text-center relative overflow-hidden ring-4 ring-blue-500/20">
            <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/5 rounded-full blur-3xl"></div>
            <div className="relative z-10">
              <p className="text-blue-200 text-sm font-bold mb-3 uppercase tracking-widest">تولید نهایی برآورد شده</p>
              <div className="text-7xl font-black mb-1 tracking-tighter">
                {result !== null ? result.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '۰.۰۰'}
              </div>
              <div className="inline-block px-4 py-1 bg-blue-500/20 rounded-full border border-blue-500/30 text-blue-300 font-bold text-sm">بشکه (Barrels)</div>
            </div>
          </section>

          {/* Visualization Section */}
          <section className="bg-white rounded-2xl shadow-lg p-6 border border-slate-200">
            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center justify-between">
              <span>تحلیل حساسیت اسیدیته (FFA)</span>
              <span className="text-xs text-slate-400 font-normal">نمودار تولید به ازای FFAهای مختلف</span>
            </h2>
            <div className="h-64 relative">
              {excelData ? (
                <canvas ref={chartRef}></canvas>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <svg className="w-12 h-12 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  <p className="text-xs font-bold">در انتظار بارگذاری داده‌های اکسل...</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer className="w-full max-w-4xl mt-12 pt-6 border-t border-slate-200 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">
        سیستم پیش‌بینی تولید لسیتین - نسخه مهندسی ۱.۲
      </footer>
    </div>
  );
};

export default App;