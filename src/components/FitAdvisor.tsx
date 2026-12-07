import { useState, useMemo } from 'react';
import { playTactileClick } from '../utils/audio';
import {
  calculateFitRecommendation,
  convertCmToFeetInches,
  convertKgToLbs,
  MEASUREMENT_MATRIX,
  MODEL_PROFILES,
  type DrapePreference,
  type GarmentCategory,
  type SizeOption,
  type UnitSystem,
} from '../utils/fitCalculator';

export type { GarmentCategory, DrapePreference, UnitSystem, SizeOption };

export interface FitAdvisorProps {
  initialCategory?: GarmentCategory;
}

export default function FitAdvisor({ initialCategory = 'tees' }: FitAdvisorProps) {
  const [category, setCategory] = useState<GarmentCategory>(initialCategory);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  
  // Height in cm (default 182 cm ~ 6'0")
  const [heightCm, setHeightCm] = useState<number>(182);
  // Weight in kg (default 75 kg ~ 165 lbs)
  const [weightKg, setWeightKg] = useState<number>(75);
  // Drape preference
  const [drape, setDrape] = useState<DrapePreference>('standard');

  // Selected model index for live reference
  const [selectedModelIdx, setSelectedModelIdx] = useState<number>(0);

  // Derived conversions
  const { feet: heightFeet, inches: heightInches } = convertCmToFeetInches(heightCm);
  const weightLbs = convertKgToLbs(weightKg);

  // Sizing Algorithm
  const recommendation = useMemo(
    () => calculateFitRecommendation({ heightCm, weightKg, drape, category }),
    [heightCm, weightKg, drape, category],
  );

  const handleUnitToggle = (unit: UnitSystem) => {
    playTactileClick();
    setUnitSystem(unit);
  };

  const handleCategorySelect = (cat: GarmentCategory) => {
    playTactileClick();
    setCategory(cat);
  };

  const handleDrapeSelect = (d: DrapePreference) => {
    playTactileClick();
    setDrape(d);
  };

  const handleModelSelect = (idx: number) => {
    playTactileClick();
    setSelectedModelIdx(idx);
  };

  const matrix = MEASUREMENT_MATRIX[category];
  const activeModel = MODEL_PROFILES[selectedModelIdx];

  return (
    <section
      id="fit-advisor"
      className="relative bg-[#0a0a0a] text-[#f4f4f0] border-t border-b border-[#f4f4f0]/10 py-14 sm:py-24 overflow-hidden"
    >
      {/* Cyber Grid background */}
      <div className="absolute inset-0 cyber-grid opacity-20 pointer-events-none" />

      <div className="max-w-[1400px] mx-auto px-5 sm:px-10 relative z-10">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-8 sm:pb-10 border-b border-[#f4f4f0]/10">
          <div>
            <p className="font-manrope font-light text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-[#f4f4f0]/55 mb-2.5">
              Anthropometric Matrix · Dimensional System
            </p>
            <h2 className="font-editorial font-light text-4xl sm:text-6xl md:text-[4.25rem] tracking-[-0.015em] text-[#f4f4f0] leading-[0.98] m-0">
              Fit <span className="italic text-[#f4f4f0]/85">Advisor</span>
            </h2>
          </div>

          {/* Unit System Toggle (CM / Metric vs IN / Imperial) */}
          <div className="flex items-center border border-[#f4f4f0]/20 bg-[#0a0a0a] p-1 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => handleUnitToggle('metric')}
              className={`font-mono text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest px-3 sm:px-4 py-2 min-h-[40px] flex-1 sm:flex-none transition-colors cursor-pointer whitespace-nowrap ${
                unitSystem === 'metric'
                  ? 'bg-[#f4f4f0] text-[#0a0a0a] font-bold'
                  : 'text-[#f4f4f0]/60 hover:text-[#f4f4f0]'
              }`}
            >
              METRIC [CM / KG]
            </button>
            <button
              type="button"
              onClick={() => handleUnitToggle('imperial')}
              className={`font-mono text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest px-3 sm:px-4 py-2 min-h-[40px] flex-1 sm:flex-none transition-colors cursor-pointer whitespace-nowrap ${
                unitSystem === 'imperial'
                  ? 'bg-[#f4f4f0] text-[#0a0a0a] font-bold'
                  : 'text-[#f4f4f0]/60 hover:text-[#f4f4f0]'
              }`}
            >
              IMPERIAL [IN / LBS]
            </button>
          </div>
        </div>

        {/* Garment Category Tabs */}
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 pt-6 pb-8 border-b border-[#f4f4f0]/10">
          {(
            [
              { id: 'tees', label: '240 GSM BOXY TEES' },
              { id: 'waffles', label: '240 GSM COTTON BLEND WAFFLES' },
              { id: 'hoodies', label: '360 GSM PURE COTTON HOODIES' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleCategorySelect(t.id)}
              className={`font-mono text-[11px] sm:text-xs uppercase tracking-[0.14em] sm:tracking-[0.2em] py-3 px-4 sm:px-5 min-h-[44px] border transition-all cursor-pointer text-left sm:text-center ${
                category === t.id
                  ? 'border-[#f4f4f0] bg-[#f4f4f0] text-[#0a0a0a] font-bold shadow-md'
                  : 'border-[#f4f4f0]/20 bg-transparent text-[#f4f4f0]/65 hover:border-[#f4f4f0]/50 hover:text-[#f4f4f0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Dual Column Layout: Sizing Calculator vs Dimensional Matrix & Model Reference */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 pt-8 sm:pt-12 items-start">
          
          {/* Column 1: Interactive Fit Calculator (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="border border-[#f4f4f0]/25 bg-[#0a0a0a] p-5 sm:p-8 corner-tick relative flex flex-col gap-6">
              
              <div className="flex items-center justify-between pb-4 border-b border-[#f4f4f0]/10 gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#f4f4f0]/55 font-bold">
                  CALCULATOR // PARAMETRIC INPUT
                </span>
                <span className="px-2 py-0.5 border border-[#f4f4f0]/30 font-mono text-[9px] uppercase tracking-widest text-[#f4f4f0]/70 whitespace-nowrap shrink-0">
                  REAL-TIME
                </span>
              </div>

              {/* Height Input */}
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-baseline font-mono text-xs gap-2">
                  <span className="uppercase tracking-widest text-[#f4f4f0]/60">BODY HEIGHT:</span>
                  <span className="text-[#f4f4f0] font-bold text-sm tabular-nums">
                    {unitSystem === 'metric' ? `${heightCm} CM` : `${heightFeet}' ${heightInches}" (${heightCm} CM)`}
                  </span>
                </div>
                <input
                  type="range"
                  min="152"
                  max="204"
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="w-full accent-[#f4f4f0] bg-[#f4f4f0]/10 h-2 cursor-pointer"
                  aria-label="Body height slider"
                />
                <div className="flex justify-between font-mono text-[9px] text-[#f4f4f0]/35 uppercase tabular-nums">
                  <span>152 cm (5'0")</span>
                  <span>178 cm (5'10")</span>
                  <span>204 cm (6'8")</span>
                </div>
              </div>

              {/* Weight Input */}
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-baseline font-mono text-xs gap-2">
                  <span className="uppercase tracking-widest text-[#f4f4f0]/60">BODY WEIGHT:</span>
                  <span className="text-[#f4f4f0] font-bold text-sm tabular-nums">
                    {unitSystem === 'metric' ? `${weightKg} KG` : `${weightLbs} LBS (${weightKg} KG)`}
                  </span>
                </div>
                <input
                  type="range"
                  min="48"
                  max="120"
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full accent-[#f4f4f0] bg-[#f4f4f0]/10 h-2 cursor-pointer"
                  aria-label="Body weight slider"
                />
                <div className="flex justify-between font-mono text-[9px] text-[#f4f4f0]/35 uppercase tabular-nums">
                  <span>48 kg (105 lbs)</span>
                  <span>75 kg (165 lbs)</span>
                  <span>120 kg (265 lbs)</span>
                </div>
              </div>

              {/* Drape Preference Selector */}
              <div className="flex flex-col gap-2 pt-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#f4f4f0]/60">
                  DRAPE ARCHITECTURE PREFERENCE:
                </span>
                <div className="flex flex-col gap-2">
                  {(
                    [
                      {
                        id: 'oversized',
                        title: 'AGGRESSIVE OVERSIZED',
                        desc: '+2 drape margin. High-slouch drop shoulder, elongated hem.',
                      },
                      {
                        id: 'standard',
                        title: 'STANDARD BOXY',
                        desc: 'Calibrated SKAUNS cut. Clean perpendicular drape, zero cling.',
                      },
                      {
                        id: 'fitted',
                        title: 'FITTED STREETWEAR',
                        desc: 'True to anatomy. Minimal excess drape, sharp perimeter.',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleDrapeSelect(opt.id)}
                      className={`text-left p-3 min-h-[48px] border transition-all cursor-pointer ${
                        drape === opt.id
                          ? 'border-[#f4f4f0] bg-[#f4f4f0]/10'
                          : 'border-[#f4f4f0]/15 hover:border-[#f4f4f0]/30 bg-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono text-xs font-bold uppercase tracking-wider ${drape === opt.id ? 'text-[#f4f4f0]' : 'text-[#f4f4f0]/75'}`}>
                          {opt.title}
                        </span>
                        {drape === opt.id && (
                          <span className="w-2 h-2 bg-[#f4f4f0] rounded-none inline-block shrink-0" />
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-[#f4f4f0]/55 mt-1 leading-normal">
                        {opt.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Calculated Recommendation Card */}
              <div className="border border-[#f4f4f0] bg-[#f4f4f0] text-[#0a0a0a] p-5 corner-tick-all shadow-xl">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0a0a0a]/70 block font-bold">
                      CALCULATED RECOMMENDATION
                    </span>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="font-bebas text-5xl sm:text-6xl leading-none font-bold text-[#0a0a0a]">
                        SIZE {recommendation.size}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#0a0a0a]/80 bg-[#0a0a0a]/10 px-2 py-1 tabular-nums">
                      {recommendation.confidence}% MATCH
                    </span>
                  </div>
                </div>

                <p className="font-mono text-xs text-[#0a0a0a]/90 leading-relaxed mt-4 pt-3 border-t border-[#0a0a0a]/20">
                  {recommendation.narrative}
                </p>
              </div>

            </div>
          </div>

          {/* Column 2: Dimensional Matrix Table & Model Specs (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-6 sm:gap-8">
            
            {/* Dimensional Matrix Table */}
            <div className="border border-[#f4f4f0]/20 bg-[#0a0a0a] p-5 sm:p-8 corner-tick relative">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 sm:mb-6 border-b border-[#f4f4f0]/10 gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#f4f4f0]/55 block">
                    ENGINEERING SPECS
                  </span>
                  <h3 className="font-syne font-bold text-lg sm:text-xl uppercase tracking-tight text-[#f4f4f0]">
                    GARMENT DIMENSION MATRIX ({unitSystem === 'metric' ? 'CM' : 'INCHES'})
                  </h3>
                </div>
                <div className="font-mono text-[10px] text-[#f4f4f0]/45 uppercase tracking-widest">
                  FLAT-BED BENCH SPEC
                </div>
              </div>

              <p className="sm:hidden font-mono text-[9px] uppercase tracking-widest text-[#f4f4f0]/40 mb-2">
                Swipe table horizontally →
              </p>

              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full min-w-[540px] text-left font-mono text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-[#f4f4f0]/20 text-[#f4f4f0]/55 text-[10px] tracking-widest uppercase">
                      <th className="py-3 px-2.5 sm:px-3">SIZE</th>
                      <th className="py-3 px-2.5 sm:px-3">CHEST</th>
                      <th className="py-3 px-2.5 sm:px-3">LENGTH</th>
                      <th className="py-3 px-2.5 sm:px-3">SHOULDER</th>
                      <th className="py-3 px-2.5 sm:px-3">SLEEVE</th>
                      <th className="py-3 px-2.5 sm:px-3 text-right">STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.map((row) => {
                      const isRecommended = row.size === recommendation.size;
                      return (
                        <tr
                          key={row.size}
                          className={`border-b transition-colors ${
                            isRecommended
                              ? 'bg-[#f4f4f0]/15 border-[#f4f4f0] text-white font-bold'
                              : 'border-[#f4f4f0]/10 text-[#f4f4f0]/75 hover:bg-[#f4f4f0]/[0.03]'
                          }`}
                        >
                          <td className="py-3.5 px-2.5 sm:px-3 font-bebas text-lg tracking-wider">
                            <div className="flex items-center gap-2">
                              {isRecommended && <span className="w-1.5 h-1.5 bg-[#f4f4f0]" />}
                              <span>{row.size}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-2.5 sm:px-3">
                            {unitSystem === 'metric' ? `${row.chestCm} cm` : `${row.chestIn}"`}
                          </td>
                          <td className="py-3.5 px-2.5 sm:px-3">
                            {unitSystem === 'metric' ? `${row.lengthCm} cm` : `${row.lengthIn}"`}
                          </td>
                          <td className="py-3.5 px-2.5 sm:px-3">
                            {unitSystem === 'metric' ? `${row.shoulderCm} cm` : `${row.shoulderIn}"`}
                          </td>
                          <td className="py-3.5 px-2.5 sm:px-3">
                            {unitSystem === 'metric' ? `${row.sleeveCm} cm` : `${row.sleeveIn}"`}
                          </td>
                          <td className="py-3.5 px-2.5 sm:px-3 text-right">
                            {isRecommended ? (
                              <span className="inline-block bg-[#f4f4f0] text-[#0a0a0a] text-[9px] px-2 py-0.5 tracking-widest uppercase font-bold">
                                RECOMMENDED
                              </span>
                            ) : (
                              <span className="text-[#f4f4f0]/35 text-[10px]">STANDARD</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-[#f4f4f0]/10 flex flex-col sm:flex-row gap-1 sm:justify-between font-mono text-[9px] text-[#f4f4f0]/45 uppercase tracking-widest">
                <span>TOLERANCE: ±0.5 CM / 0.2 INCHES</span>
                <span>PRE-SHRUNK INDUSTRIAL COLD-CURE</span>
              </div>
            </div>

            {/* Live Model Reference Section */}
            <div className="border border-[#f4f4f0]/20 bg-[#0a0a0a] p-5 sm:p-8 corner-tick relative">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-5 sm:mb-6 border-b border-[#f4f4f0]/10 gap-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#f4f4f0]/55 block">
                    RUNWAY REFERENCE
                  </span>
                  <h3 className="font-syne font-bold text-lg sm:text-xl uppercase tracking-tight text-[#f4f4f0]">
                    MODEL REFERENCE TELEMETRY
                  </h3>
                </div>

                {/* Model switcher tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {MODEL_PROFILES.map((m, idx) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleModelSelect(idx)}
                      className={`font-mono text-xs uppercase px-3 py-2 min-h-[40px] border transition-colors cursor-pointer whitespace-nowrap ${
                        selectedModelIdx === idx
                          ? 'border-[#f4f4f0] bg-[#f4f4f0] text-[#0a0a0a] font-bold'
                          : 'border-[#f4f4f0]/20 text-[#f4f4f0]/65 hover:border-[#f4f4f0]/40'
                      }`}
                    >
                      MODEL 0{idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Model Spec Card */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-center">
                <div className="md:col-span-5 bg-[#f4f4f0]/[0.04] border border-[#f4f4f0]/15 p-4 sm:p-5 font-mono text-xs flex flex-col gap-3">
                  <div className="flex justify-between gap-2 border-b border-[#f4f4f0]/10 pb-2">
                    <span className="text-[#f4f4f0]/55">MODEL</span>
                    <span className="text-[#f4f4f0] font-bold text-right">{activeModel.name}</span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#f4f4f0]/10 pb-2">
                    <span className="text-[#f4f4f0]/55">HEIGHT</span>
                    <span className="text-[#f4f4f0] font-bold tabular-nums">
                      {unitSystem === 'metric' ? activeModel.heightMetric : activeModel.heightImperial}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#f4f4f0]/10 pb-2">
                    <span className="text-[#f4f4f0]/55">WEIGHT</span>
                    <span className="text-[#f4f4f0] font-bold tabular-nums">
                      {unitSystem === 'metric' ? activeModel.weightMetric : activeModel.weightImperial}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-1">
                    <span className="text-[#f4f4f0]/55">SIZE WORN</span>
                    <span className="text-[#f4f4f0] font-black text-sm bg-[#f4f4f0]/20 px-2 py-0.5">
                      SIZE {activeModel.sizeWorn}
                    </span>
                  </div>
                </div>

                <div className="md:col-span-7 flex flex-col gap-3">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#f4f4f0]/55">
                    GARMENT ON FRAME: <span className="text-[#f4f4f0] font-bold">{activeModel.categoryLabel}</span>
                  </div>
                  <p className="font-mono text-xs text-[#f4f4f0]/90 leading-relaxed border-l-2 border-[#f4f4f0] pl-4 py-1">
                    "{activeModel.fitAssessment}"
                  </p>
                  <p className="font-mono text-[11px] text-[#f4f4f0]/65 leading-normal pl-4">
                    {activeModel.silhouetteNote}
                  </p>
                </div>
              </div>

            </div>

          </div>

        </div>

      </div>
    </section>
  );
}
