import { useCallback, useEffect, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { ShockwaveCanvas, SimulationStats } from './vfx/ShockwaveCanvas';
import { CameraPresetId, DEFAULT_VFX_PARAMS, VfxParams, VfxPreset } from './vfx/unityCurves';

export function App() {
  const [params, setParams] = useState<VfxParams>(DEFAULT_VFX_PARAMS);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [stats, setStats] = useState<SimulationStats>({
    activeParticles: 1,
    meshSource: 'FBX (UV_Distorted_PolarCord_InOut)',
    elapsedTime: 0,
  });

  const handlePatchParams = useCallback((patch: Partial<VfxParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyPreset = useCallback((preset: VfxPreset) => {
    setParams((prev) => ({ ...prev, ...preset.params }));
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleTriggerBurst = useCallback(() => {
    setBurstTrigger((n) => n + 1);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setBurstTrigger((n) => n + 1);
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'p' || e.key === 'P') {
        setParams((prev) => ({ ...prev, playing: !prev.playing }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#111827]">
      {/* Dedicated isolated WebGL canvas container */}
      <ShockwaveCanvas
        params={params}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        burstTrigger={burstTrigger}
        onStatsUpdate={setStats}
      />

      {/* Minimal Top-Left Spec Badge (non-blocking, static typography, no pulsating dots) */}
      <div className="fixed top-4 left-4 z-10 pointer-events-none">
        <div className="px-3.5 py-2 rounded-xl bg-[#0b1120]/90 border border-slate-700/75 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold tracking-wide text-slate-100">
              yy_Shockwave_1_alpha_soft
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
              UberFXSG · WebGL
            </span>
          </div>
          <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-400 font-mono tabular-nums">
            <span>Active: {stats.activeParticles}</span>
            <span>Speed: {params.simulationSpeed.toFixed(2)}x</span>
            <span className="hidden sm:inline">{stats.meshSource}</span>
          </div>
        </div>
      </div>

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        params={params}
        cameraPreset={cameraPreset}
        onChangeParams={handlePatchParams}
        onApplyPreset={handleApplyPreset}
        onSelectCamera={handleSelectCamera}
        onTriggerBurst={handleTriggerBurst}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
      />
    </div>
  );
}

export default App;
