import React, { useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileArchive,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shapes,
  Share2,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  buildFullBundleZip,
  ExportFormatId,
  getExportArtifact,
} from '../vfx/exportGenerators';
import { SHOCKWAVE_SHAPES } from '../vfx/shockwaveShapes';
import {
  AlignmentMode,
  CameraPresetId,
  DEFAULT_VFX_PARAMS,
  ORIGINAL_UNITY_PARAMS,
  VFX_PRESETS,
  VfxParams,
  VfxPreset,
} from '../vfx/unityCurves';

type DockTab = 'presets' | 'shapes' | 'particles' | 'shader' | 'export' | 'unity';

interface ControlDockProps {
  params: VfxParams;
  cameraPreset: CameraPresetId;
  onChangeParams: (patch: Partial<VfxParams>) => void;
  onApplyPreset: (preset: VfxPreset) => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onTriggerBurst: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const CAMERA_OPTIONS: { id: CameraPresetId; label: string }[] = [
  { id: 'iso', label: 'ARPG Iso' },
  { id: 'unity', label: 'Unity Front' },
  { id: 'top', label: 'Top-Down' },
  { id: 'side', label: 'Side' },
];

export const ControlDock: React.FC<ControlDockProps> = ({
  params,
  cameraPreset,
  onChangeParams,
  onApplyPreset,
  onSelectCamera,
  onTriggerBurst,
  collapsed,
  onToggleCollapse,
}) => {
  const [activeTab, setActiveTab] = useState<DockTab>('presets');
  const [exportFormat, setExportFormat] = useState<ExportFormatId>('threejs-ts');
  const [exportSource, setExportSource] = useState<'original' | 'current'>('original');
  const [copied, setCopied] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);

  const exportParams = exportSource === 'original' ? ORIGINAL_UNITY_PARAMS : params;
  const exportArtifact = getExportArtifact(exportFormat, exportParams);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportArtifact.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback via temporary textarea
      const ta = document.createElement('textarea');
      ta.value = exportArtifact.content;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([exportArtifact.content], { type: exportArtifact.mimeType });
    triggerDownload(blob, exportArtifact.filename);
  };

  const handleDownloadZip = async () => {
    if (zipBusy) return;
    setZipBusy(true);
    try {
      const zipBlob = await buildFullBundleZip(exportParams);
      triggerDownload(zipBlob, 'yy_Shockwave_1_alpha_soft_bundle.zip');
    } finally {
      setZipBusy(false);
    }
  };

  return (
    <div
      className="fixed bottom-5 left-1/2 z-20 flex flex-col items-center transition-transform duration-300 ease-out"
      style={{
        width: 'min(920px, 94vw)',
        transform: collapsed ? 'translate(-50%, calc(100% - 34px))' : 'translate(-50%, 0)',
      }}
    >
      {/* Collapse / Expand Drawer Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg bg-[#0f172a] border border-b-0 border-slate-700/80 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        title="Toggle controls (H)"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{collapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
      </button>

      {/* Main Dock Panel (solid surface, zero backdrop-blur over WebGL) */}
      <div className="w-full rounded-xl rounded-t-xl bg-[#0b1120]/95 border border-slate-700/80 shadow-2xl px-4 py-3 text-slate-100">
        {/* Top Bar: Playback + Tabs + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeParams({ playing: !params.playing })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 border border-slate-700 transition-colors cursor-pointer"
              title="Play / Pause (P)"
            >
              {params.playing ? <Pause className="w-3.5 h-3.5 text-sky-400" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
              <span>{params.playing ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={onTriggerBurst}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white transition-colors cursor-pointer"
              title="Emit Shockwave Burst (Space)"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Pulse</span>
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
            {(
              [
                { id: 'presets', label: 'Presets', icon: Sparkles },
                { id: 'shapes', label: 'Shapes', icon: Shapes },
                { id: 'particles', label: 'Particles', icon: Layers },
                { id: 'shader', label: 'Shader', icon: Sliders },
                { id: 'export', label: 'Export', icon: Share2 },
                { id: 'unity', label: 'Info', icon: Camera },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onChangeParams(DEFAULT_VFX_PARAMS)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs text-slate-400 hover:text-slate-200 border border-slate-800 transition-colors cursor-pointer"
            title="Reset to yy_Shockwave_1_alpha_soft defaults"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="pt-3">
          {activeTab === 'presets' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              {/* Material / VFX Presets */}
              <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {VFX_PRESETS.map((preset) => {
                  const selected = params.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyPreset(preset)}
                      className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-800 border-sky-500/80 text-white'
                          : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                          style={{ backgroundColor: preset.swatchA }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                          style={{ backgroundColor: preset.swatchB }}
                        />
                        <span className="text-xs font-semibold truncate">{preset.label}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate">{preset.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              {/* Camera & Alignment Controls */}
              <div className="md:col-span-5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] text-slate-400 font-medium">Camera</span>
                  <div className="flex items-center gap-1">
                    {CAMERA_OPTIONS.map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => onSelectCamera(cam.id)}
                        className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                          cameraPreset === cam.id
                            ? 'bg-sky-600/30 border-sky-500 text-sky-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 font-medium">Plane</span>
                    {(['ground', 'unity'] as AlignmentMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeParams({ alignment: mode })}
                        className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                          params.alignment === mode
                            ? 'bg-slate-700 border-slate-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mode === 'ground' ? 'Ground XZ' : 'Unity XY'}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onChangeParams({ showArena: !params.showArena })}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                      params.showArena
                        ? 'bg-emerald-600/20 border-emerald-500/60 text-emerald-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Dais: {params.showArena ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'shapes' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {SHOCKWAVE_SHAPES.map((shape) => {
                const selected = params.shapeId === shape.id;
                return (
                  <button
                    key={shape.id}
                    type="button"
                    onClick={() => onChangeParams({ shapeId: shape.id })}
                    className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-slate-800 border-sky-500/80 text-white'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate mb-0.5">{shape.label}</div>
                    <p className="text-[10px] text-slate-400 leading-tight line-clamp-2">
                      {shape.description}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'particles' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <SliderField
                label="Simulation Speed"
                value={params.simulationSpeed}
                min={0.2}
                max={3.0}
                step={0.05}
                unit="x"
                onChange={(v) => onChangeParams({ simulationSpeed: v })}
              />
              <SliderField
                label="Emission Rate"
                value={params.emissionRate}
                min={0.2}
                max={4.0}
                step={0.1}
                unit="/s"
                onChange={(v) => onChangeParams({ emissionRate: v })}
              />
              <SliderField
                label="Transform Scale"
                value={params.baseScale}
                min={1.0}
                max={5.0}
                step={0.1}
                unit="m"
                onChange={(v) => onChangeParams({ baseScale: v })}
              />
              <SliderField
                label="Start Lifetime"
                value={params.lifetime}
                min={1.5}
                max={8.0}
                step={0.1}
                unit="s"
                onChange={(v) => onChangeParams({ lifetime: v })}
              />
            </div>
          )}

          {activeTab === 'shader' && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-center">
              <SliderField
                label="HDR Intensity"
                value={params.intensityScale}
                min={2.0}
                max={18.0}
                step={0.5}
                onChange={(v) => onChangeParams({ intensityScale: v })}
              />
              <SliderField
                label="Distortion"
                value={params.distortionIntensity}
                min={0.0}
                max={5.0}
                step={0.1}
                onChange={(v) => onChangeParams({ distortionIntensity: v })}
              />
              <SliderField
                label="Erosion Mult"
                value={params.erosionMultiplier}
                min={0.4}
                max={1.6}
                step={0.05}
                onChange={(v) => onChangeParams({ erosionMultiplier: v })}
              />
              <SliderField
                label="V-Scroll Speed"
                value={params.vSpeed}
                min={-3.0}
                max={1.0}
                step={0.1}
                onChange={(v) => onChangeParams({ vSpeed: v })}
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="color"
                    value={params.secondaryColor}
                    onChange={(e) => onChangeParams({ secondaryColor: e.target.value, colorBlend: Math.max(0.35, params.colorBlend) })}
                    className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
                  />
                  <span>Tint</span>
                </label>
                <button
                  type="button"
                  onClick={() => onChangeParams({ uvDebug: !params.uvDebug })}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                    params.uvDebug
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  UV Grid
                </button>
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'threejs-ts', label: 'Three.js Module (.ts)' },
                      { id: 'html-embed', label: 'Standalone HTML (.html)' },
                      { id: 'json-spec', label: 'Config & Curves (.json)' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setExportFormat(fmt.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                        exportFormat === fmt.id
                          ? 'bg-sky-600/30 border-sky-500 text-sky-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyExport}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-100 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-300" />}
                    <span>{copied ? 'Copied' : 'Copy Code'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSingle}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-100 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                    <span>{exportArtifact.filename}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={zipBusy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                    title="Download code + FBX mesh + Unity textures as a ZIP bundle"
                  >
                    <FileArchive className="w-3.5 h-3.5" />
                    <span>{zipBusy ? 'Packing...' : 'Full Bundle (.zip)'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-md bg-slate-900 border border-slate-800 p-0.5">
                    <button
                      type="button"
                      onClick={() => setExportSource('original')}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                        exportSource === 'original'
                          ? 'bg-emerald-600/30 text-emerald-200 border border-emerald-500/60'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      Original Unity
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportSource('current')}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                        exportSource === 'current'
                          ? 'bg-sky-600/30 text-sky-200 border border-sky-500/60'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      Current Studio
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 hidden sm:block">{exportArtifact.description}</p>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  Distortion {exportParams.distortionIntensity.toFixed(2)} · Erosion {exportParams.erosionMultiplier.toFixed(2)} · V-Speed {exportParams.vSpeed.toFixed(2)}
                </span>
              </div>

              <pre className="w-full max-h-24 overflow-auto rounded-lg bg-slate-950 border border-slate-800 p-2.5 text-[10px] leading-relaxed font-mono text-slate-300 select-text">
                {exportArtifact.content}
              </pre>
            </div>
          )}

          {activeTab === 'unity' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-300">
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2.5">
                <div className="font-semibold text-slate-100 mb-1">Prefab & Mesh</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Ported <span className="text-slate-200">yy_Shockwave_1_alpha_soft.prefab</span> with{' '}
                  <span className="text-slate-200">UV_Distorted_PolarCord_InOut.fbx</span>, cubic Hermite curves
                  (Size, Intensity, Erosion, U/V Offset), and ColorModule gradients.
                </p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2.5">
                <div className="font-semibold text-slate-100 mb-1">UberFXSG Shader & Maps</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  GLSL port of <span className="text-slate-200">UberFXSG.shadergraph</span> sampling{' '}
                  <span className="text-slate-200">Tx_Line_02_up_nomipmap.tga</span>,{' '}
                  <span className="text-slate-200">Gradient_maker_double_Fade_tappered.png</span>, and{' '}
                  <span className="text-slate-200">Tx_Noise_05.png</span>.
                </p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-2.5">
                <div className="font-semibold text-slate-100 mb-1">Migrated Scope</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Unity URP/2D project settings and the inactive built-in pipeline{' '}
                  <span className="text-slate-200">DistortionGrabber.cs</span> pass (disabled when{' '}
                  <span className="text-slate-200">_DistortionEnable: 0</span>) were omitted.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}

const SliderField: React.FC<SliderFieldProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-400 font-medium">{label}</span>
      <span className="text-slate-200 font-mono tabular-nums">
        {value.toFixed(step >= 0.5 ? 1 : 2)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      className="vfx-slider w-full"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);
