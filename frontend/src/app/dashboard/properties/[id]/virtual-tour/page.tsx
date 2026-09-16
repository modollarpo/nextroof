'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import {
  Upload, Plus, Trash2, Eye, Code, Save,
  MapPin, Home, Bath, Sofa, ChefHat, Car, Wifi, Star,
  Check, AlertCircle, Copy,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Alert, Spinner } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { SITE_URL } from '@/lib/config';
import { toast } from 'react-hot-toast';

// ── Types ──────────────────────────────────────────────────────
interface Hotspot {
  id: string;
  yaw: number;      // 0–360
  pitch: number;    // -90–90
  label: string;
  description: string;
  icon: string;
}

interface TourScene {
  id: string;
  title: string;
  panoramaUrl: string;
  panoramaFile?: File;
  hotspots: Hotspot[];
  isUploading?: boolean;
}

const HOTSPOT_ICONS = [
  { value: 'home',    icon: Home,    label: 'Room' },
  { value: 'bath',    icon: Bath,    label: 'Bathroom' },
  { value: 'sofa',    icon: Sofa,    label: 'Lounge' },
  { value: 'chef',    icon: ChefHat, label: 'Kitchen' },
  { value: 'car',     icon: Car,     label: 'Parking' },
  { value: 'wifi',    icon: Wifi,    label: 'Feature' },
  { value: 'star',    icon: Star,    label: 'Highlight' },
  { value: 'pin',     icon: MapPin,  label: 'Point of Interest' },
];

function HotspotMarker({ hotspot, selected, onClick }: { hotspot: Hotspot; selected: boolean; onClick: () => void }) {
  const IconEntry = HOTSPOT_ICONS.find(h => h.value === hotspot.icon) ?? HOTSPOT_ICONS[0];
  const Icon      = IconEntry.icon;

  // Convert yaw/pitch to screen percentage for the preview
  const x = ((hotspot.yaw + 180) / 360) * 100;
  const y = ((90 - hotspot.pitch) / 180) * 100;

  return (
    <button
      type="button"
      onClick={onClick}
      style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)' }}
      className={`absolute z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold shadow-lg transition-all press-scale ${
        selected
          ? 'bg-[rgb(var(--nr-teal))] text-white ring-2 ring-white scale-110'
          : 'bg-white/90 text-[rgb(var(--nr-navy))] hover:bg-white border border-slate-200'
      }`}
      title={hotspot.label}
    >
      <Icon className="w-3 h-3" />
      <span className="max-w-[80px] truncate">{hotspot.label}</span>
    </button>
  );
}

// ── Main component ─────────────────────────────────────────────
export default function VirtualTourBuilderPage() {
  const { id: propertyId } = useParams<{ id: string }>();
  const qc  = useQueryClient();
  const [scenes,         setScenes]         = useState<TourScene[]>([]);
  const [activeScene,    setActiveScene]     = useState(0);
  const [selectedHotspot,setSelectedHotspot] = useState<string | null>(null);
  const [editingHotspot, setEditingHotspot]  = useState<Hotspot | null>(null);
  const [placingHotspot, setPlacingHotspot]  = useState(false);
  const [activeTab,      setActiveTab]       = useState<'scenes' | 'hotspots' | 'publish'>('scenes');
  const [published,      setPublished]       = useState(false);
  const [embedCode,      setEmbedCode]       = useState('');
  const imgRef = useRef<HTMLDivElement>(null);

  // Load existing tour
  const { data: existingTour } = useQuery({
    queryKey: ['virtual-tour', propertyId],
    queryFn: async () => { const r = await api.get(`/properties/${propertyId}/virtual-tour`); return r.data as { scenes?: TourScene[] } | undefined; },
  });

  useEffect(() => {
    if (existingTour?.scenes?.length) setScenes(existingTour.scenes);
  }, [existingTour]);

  const scene = scenes[activeScene];

  // File upload handler
  const handleFileUpload = useCallback((files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) return;
      const url = URL.createObjectURL(file);
      setScenes(prev => [...prev, {
        id:            `scene-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title:         file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
        panoramaUrl:   url,
        panoramaFile:  file,
        hotspots:      [],
        isUploading:   false,
      }]);
    });
    if (scenes.length === 0) setActiveScene(0);
  }, [scenes.length]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    handleFileUpload(e.dataTransfer.files);
  }, [handleFileUpload]);

  // Click on panorama to place hotspot
  const handlePanoramaClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!placingHotspot || !scene) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = (e.clientX - rect.left) / rect.width;
    const yPct = (e.clientY - rect.top)  / rect.height;
    const yaw   = xPct * 360 - 180;
    const pitch = 90 - yPct * 180;

    const newHotspot: Hotspot = {
      id:          `hs-${Date.now()}`,
      yaw:         Math.round(yaw * 10) / 10,
      pitch:       Math.round(pitch * 10) / 10,
      label:       'New hotspot',
      description: '',
      icon:        'pin',
    };
    setScenes(prev => prev.map((s, i) =>
      i === activeScene ? { ...s, hotspots: [...s.hotspots, newHotspot] } : s
    ));
    setEditingHotspot(newHotspot);
    setSelectedHotspot(newHotspot.id);
    setPlacingHotspot(false);
  }, [placingHotspot, scene, activeScene]);

  const updateHotspot = (updated: Hotspot) => {
    setScenes(prev => prev.map((s, i) =>
      i === activeScene ? { ...s, hotspots: s.hotspots.map(h => h.id === updated.id ? updated : h) } : s
    ));
    setEditingHotspot(updated);
  };

  const deleteHotspot = (hsId: string) => {
    setScenes(prev => prev.map((s, i) =>
      i === activeScene ? { ...s, hotspots: s.hotspots.filter(h => h.id !== hsId) } : s
    ));
    setSelectedHotspot(null);
    setEditingHotspot(null);
  };

  const deleteScene = (idx: number) => {
    setScenes(prev => prev.filter((_, i) => i !== idx));
    setActiveScene(prev => Math.max(0, prev > idx ? prev - 1 : prev));
  };

  // Save & publish
  const { mutate: saveTour, isPending: saving } = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      const sceneMeta = scenes.map((s, i) => ({ id: s.id, title: s.title, hotspots: s.hotspots, order: i }));
      formData.append('scenes', JSON.stringify(sceneMeta));
      scenes.forEach((s, i) => {
        if (s.panoramaFile) formData.append(`panorama_${i}`, s.panoramaFile);
      });
      const r = await api.post(`/properties/${propertyId}/virtual-tour`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return r.data;
    },
    onSuccess: (d: { tourId?: string }) => {
      toast.success('Virtual tour saved!');
      setPublished(true);
      setEmbedCode(`<iframe src="${SITE_URL}/embed/tour/${d?.tourId ?? propertyId}" width="100%" height="600" frameborder="0" allowfullscreen></iframe>`);
      qc.invalidateQueries({ queryKey: ['virtual-tour', propertyId] });
    },
    onError: () => toast.error('Failed to save tour'),
  });

  const TABS = [
    { id: 'scenes',   label: `Scenes (${scenes.length})` },
    { id: 'hotspots', label: `Hotspots${scene ? ` (${scene.hotspots.length})` : ''}` },
    { id: 'publish',  label: 'Publish' },
  ] as const;

  return (
    <DashboardShell title="Virtual Tour Builder" subtitle="Properties">
      <div className="page-container space-y-5">

        {/* Status bar */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-teal-50 flex items-center justify-center">
              <Eye className="w-4 h-4 text-teal-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">360° Virtual Tour</p>
              <p className="text-xs text-slate-500">{scenes.length} scene{scenes.length !== 1 ? 's' : ''} · {scenes.reduce((n, s) => n + s.hotspots.length, 0)} hotspot{scenes.reduce((n, s) => n + s.hotspots.length, 0) !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <button onClick={() => saveTour()} disabled={saving || scenes.length === 0}
            className="btn btn-primary gap-2">
            {saving ? <Spinner size="sm" /> : <Save className="w-4 h-4" />}
            Save & Publish
          </button>
        </div>

        {published && (
          <Alert variant="success">
            Tour published! <a href={`/properties/${propertyId}/tour`} className="underline font-semibold">View live</a>
          </Alert>
        )}

        {/* Main layout */}
        <div className="grid lg:grid-cols-3 gap-5">
          {/* ── Left panel: tabs ─────────────────────────── */}
          <div className="space-y-4">
            {/* Tab nav */}
            <div className="tabs-scroll">
              {TABS.map(t => (
                <button key={t.id} onClick={() => setActiveTab(t.id as any)}
                  className={t.id === activeTab ? 'tab-scroll-active' : 'tab-scroll'}>
                  {t.label}
                </button>
              ))}
            </div>

            {/* Scenes tab */}
            {activeTab === 'scenes' && (
              <div className="space-y-3 animate-fade-in">
                {/* Drop zone */}
                <div
                  onDrop={handleDrop}
                  onDragOver={e => e.preventDefault()}
                  onClick={() => document.getElementById('pano-upload')?.click()}
                  className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center cursor-pointer hover:border-teal-400 hover:bg-teal-50/50 transition-all"
                >
                  <Upload className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700">Drop panoramas here</p>
                  <p className="text-xs text-slate-500 mt-0.5">Equirectangular JPG/PNG, ideally 4096×2048px</p>
                  <input id="pano-upload" type="file" accept="image/*" multiple className="hidden"
                    onChange={e => handleFileUpload(e.target.files)} />
                </div>

                {scenes.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-2">No scenes yet — upload your first panorama above</p>
                ) : (
                  scenes.map((s, i) => (
                    <div key={s.id}
                      onClick={() => setActiveScene(i)}
                      className={`card p-3 cursor-pointer transition-all ${i === activeScene ? 'ring-2 ring-[rgb(var(--nr-teal))]' : ''}`}>
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-slate-100 relative">
                          <Image src={s.panoramaUrl} alt={s.title} fill className="object-cover" sizes="64px" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <input
                            value={s.title}
                            onChange={e => setScenes(prev => prev.map((sc, j) => j === i ? { ...sc, title: e.target.value } : sc))}
                            onClick={e => e.stopPropagation()}
                            className="text-sm font-semibold text-slate-900 bg-transparent border-0 outline-none w-full hover:bg-slate-50 rounded px-0.5"
                          />
                          <p className="text-xs text-slate-500">{s.hotspots.length} hotspot{s.hotspots.length !== 1 ? 's' : ''}</p>
                        </div>
                        <button onClick={e => { e.stopPropagation(); deleteScene(i); }}
                          className="p-1 text-slate-300 hover:text-red-400 transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Hotspots tab */}
            {activeTab === 'hotspots' && (
              <div className="space-y-3 animate-fade-in">
                {!scene ? (
                  <Alert variant="info">Upload a scene first, then add hotspots.</Alert>
                ) : (
                  <>
                    <button
                      onClick={() => setPlacingHotspot(p => !p)}
                      className={`w-full btn btn-sm gap-2 ${placingHotspot ? 'btn-primary' : 'btn-secondary'}`}>
                      <MapPin className="w-4 h-4" />
                      {placingHotspot ? 'Click on panorama to place…' : 'Add hotspot'}
                    </button>

                    {scene.hotspots.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-2">No hotspots on this scene</p>
                    ) : (
                      scene.hotspots.map(hs => (
                        <div key={hs.id}
                          onClick={() => { setSelectedHotspot(hs.id); setEditingHotspot(hs); }}
                          className={`card p-3 cursor-pointer transition-all ${selectedHotspot === hs.id ? 'ring-2 ring-[rgb(var(--nr-teal))]' : ''}`}>
                          <div className="flex items-center gap-2">
                            {(() => { const entry = HOTSPOT_ICONS.find(h => h.value === hs.icon) ?? HOTSPOT_ICONS[0]; const Icon = entry.icon; return <Icon className="w-4 h-4 text-teal-600 flex-shrink-0" />; })()}
                            <span className="text-sm font-medium text-slate-900 flex-1 truncate">{hs.label}</span>
                            <button onClick={e => { e.stopPropagation(); deleteHotspot(hs.id); }}
                              className="p-1 text-slate-300 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                          </div>
                          <p className="text-xs text-slate-500 mt-1 pl-6">Yaw {hs.yaw}° · Pitch {hs.pitch}°</p>
                        </div>
                      ))
                    )}

                    {/* Hotspot editor */}
                    {editingHotspot && (
                      <div className="card p-4 space-y-3 border-2 border-teal-200">
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Edit Hotspot</p>
                        <div>
                          <label className="label">Label</label>
                          <input className="input" value={editingHotspot.label}
                            onChange={e => updateHotspot({ ...editingHotspot, label: e.target.value })} />
                        </div>
                        <div>
                          <label className="label">Description</label>
                          <textarea className="textarea" rows={2} value={editingHotspot.description}
                            onChange={e => updateHotspot({ ...editingHotspot, description: e.target.value })}
                            placeholder="What should buyers see here?" />
                        </div>
                        <div>
                          <label className="label">Icon</label>
                          <div className="grid grid-cols-4 gap-1.5">
                            {HOTSPOT_ICONS.map(({ value, icon: Icon, label }) => (
                              <button key={value} type="button"
                                onClick={() => updateHotspot({ ...editingHotspot, icon: value })}
                                title={label}
                                className={`p-2 rounded-lg flex items-center justify-center transition-colors ${
                                  editingHotspot.icon === value ? 'bg-teal-100 text-teal-700' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                                }`}>
                                <Icon className="w-4 h-4" />
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="label text-[10px]">Yaw (°)</label>
                            <input type="number" min={-180} max={180} step={0.1} className="input text-sm"
                              value={editingHotspot.yaw}
                              onChange={e => updateHotspot({ ...editingHotspot, yaw: Number(e.target.value) })} />
                          </div>
                          <div>
                            <label className="label text-[10px]">Pitch (°)</label>
                            <input type="number" min={-90} max={90} step={0.1} className="input text-sm"
                              value={editingHotspot.pitch}
                              onChange={e => updateHotspot({ ...editingHotspot, pitch: Number(e.target.value) })} />
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Publish tab */}
            {activeTab === 'publish' && (
              <div className="space-y-4 animate-fade-in">
                <div className="card p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    {published ? <Check className="w-5 h-5 text-green-500" /> : <AlertCircle className="w-5 h-5 text-amber-500" />}
                    <span className="text-sm font-semibold text-slate-900">{published ? 'Published' : 'Not yet published'}</span>
                  </div>
                  {published ? (
                    <>
                      <p className="text-xs text-slate-500">Your virtual tour is live and visible on the property listing.</p>
                      <a href={`/properties/${propertyId}/tour`} target="_blank" rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm gap-1.5 w-full justify-center">
                        <Eye className="w-3.5 h-3.5" /> Preview live
                      </a>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">Upload scenes and click &apos;Save & Publish&apos; to go live.</p>
                  )}
                </div>

                {embedCode && (
                  <div className="card p-4 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <Code className="w-4 h-4 text-slate-500" />
                      <p className="text-sm font-semibold text-slate-900">Embed code</p>
                    </div>
                    <div className="relative">
                      <pre className="bg-slate-900 text-slate-300 text-[10px] p-3 rounded-xl overflow-x-auto scrollbar-thin leading-relaxed whitespace-pre-wrap break-all">
                        {embedCode}
                      </pre>
                      <button
                        onClick={() => { navigator.clipboard.writeText(embedCode); toast.success('Copied!'); }}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-500">
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-500">Paste this on any website to embed the 360° viewer.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Right panel: panorama preview ────────────── */}
          <div className="lg:col-span-2">
            {!scene ? (
              <div
                className="w-full aspect-video rounded-2xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center bg-slate-50 cursor-pointer hover:border-teal-400 hover:bg-teal-50/30 transition-all"
                onClick={() => document.getElementById('pano-upload')?.click()}
                onDrop={handleDrop}
                onDragOver={e => e.preventDefault()}
              >
                <Eye className="w-12 h-12 text-slate-300 mb-3" />
                <p className="text-sm font-medium text-slate-500">Upload a 360° panorama to get started</p>
                <p className="text-xs text-slate-500 mt-1">Drag & drop, or click to browse</p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Panorama with hotspot overlay */}
                <div
                  ref={imgRef}
                  onClick={handlePanoramaClick}
                  className={`relative w-full overflow-hidden rounded-2xl bg-slate-900 select-none ${placingHotspot ? 'cursor-crosshair ring-2 ring-teal-400' : 'cursor-default'}`}
                  style={{ aspectRatio: '2/1' }}
                >
                  <Image
                    src={scene.panoramaUrl}
                    alt={scene.title}
                    fill
                    className="object-cover"
                    draggable={false}
                    sizes="(max-width: 1024px) 100vw, 66vw"
                  />
                  {/* Hotspot markers */}
                  {scene.hotspots.map(hs => (
                    <HotspotMarker
                      key={hs.id}
                      hotspot={hs}
                      selected={selectedHotspot === hs.id}
                      onClick={() => { setSelectedHotspot(hs.id); setEditingHotspot(hs); setActiveTab('hotspots'); }}
                    />
                  ))}
                  {/* Placing hint */}
                  {placingHotspot && (
                    <div className="absolute inset-x-0 bottom-4 flex justify-center pointer-events-none">
                      <span className="bg-black/60 text-white text-xs px-4 py-2 rounded-full backdrop-blur-sm">
                        Click anywhere on the panorama to place a hotspot
                      </span>
                    </div>
                  )}
                  {/* Top-right label */}
                  <div className="absolute top-3 left-3 bg-black/50 text-white text-xs px-3 py-1.5 rounded-full backdrop-blur-sm">
                    {scene.title} · 360° Preview
                  </div>
                  <div className="absolute top-3 right-3 bg-black/50 text-white text-xs px-2 py-1 rounded-full backdrop-blur-sm">
                    Flat preview — full 360° in published tour
                  </div>
                </div>

                {/* Scene selector thumbnails */}
                {scenes.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                    {scenes.map((s, i) => (
                      <button key={s.id} onClick={() => setActiveScene(i)}
                        className={`relative flex-shrink-0 w-20 h-12 rounded-lg overflow-hidden border-2 transition-all ${i === activeScene ? 'border-[rgb(var(--nr-teal))] ring-2 ring-teal-200' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                        <Image src={s.panoramaUrl} alt={s.title} fill className="object-cover" sizes="80px" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick tools */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => setPlacingHotspot(p => !p)}
                    className={`btn btn-sm gap-1.5 ${placingHotspot ? 'btn-primary' : 'btn-secondary'}`}>
                    <Plus className="w-3.5 h-3.5" />
                    {placingHotspot ? 'Click panorama…' : 'Add hotspot'}
                  </button>
                  {selectedHotspot && (
                    <button onClick={() => deleteHotspot(selectedHotspot)} className="btn btn-danger btn-sm gap-1.5">
                      <Trash2 className="w-3.5 h-3.5" /> Remove selected
                    </button>
                  )}
                  <span className="ml-auto text-xs text-slate-500">{scene.hotspots.length} hotspot{scene.hotspots.length !== 1 ? 's' : ''} on this scene</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
