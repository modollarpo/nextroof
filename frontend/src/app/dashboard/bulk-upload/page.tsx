'use client';

import { useState, useRef, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Upload, FileText, Check, AlertTriangle, X, Download,
  Loader2, RefreshCw, Eye, ArrowRight,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, EmptyState, Spinner } from '@/components/ui/index';
import { parseBulkUpload, downloadTemplate, importBulkUpload, getMe } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function BulkUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [agencyId, setAgencyId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getMe()
      .then((m: any) => setAgencyId(m?.agencyId ?? m?.agency?.id ?? null))
      .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
  }, []);

  const parse = useMutation({
    mutationFn: () => parseBulkUpload(file!),
    onSuccess: (data) => setPreview(data),
    onError: () => toast.error('Parse failed'),
  });

  const importMut = useMutation({
    mutationFn: () => { if (!agencyId) throw new Error('Agency not found'); return importBulkUpload(preview.properties, agencyId); },
    onSuccess: (d: any) => {
      const count = d?.imported ?? preview?.summary?.validRows ?? 0;
      toast.success(`Imported ${count} properties`);
      setPreview(null);
    },
    onError: () => toast.error('Import failed'),
  });

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setPreview(null);
    }
  };

  const stats = preview?.summary;

  return (
    <DashboardShell title="Bulk Property Upload" subtitle="Import properties from CSV or Excel files">
      <div className="page-container section-gap">

        {/* Upload card */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
              <Upload className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Upload Properties</h3>
              <p className="text-xs text-slate-500">Supports CSV (.csv) and Excel (.xlsx) files</p>
            </div>
          </div>

          {/* Drop zone */}
          <div onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center cursor-pointer hover:border-teal-400 hover:bg-teal-50/30 transition-all">
            <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFile} />
            {file ? (
              <div className="flex items-center justify-center gap-3">
                <FileText className="w-8 h-8 text-teal-600" />
                <div className="text-left">
                  <p className="text-sm font-medium text-slate-900">{file.name}</p>
                  <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm text-slate-600 mt-3">Click to upload or drag and drop</p>
                <p className="text-xs text-slate-400 mt-1">CSV or Excel files up to 10MB</p>
              </>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-3 mt-4">
            <Button variant="primary" onClick={() => parse.mutate()} loading={parse.isPending}
              disabled={!file} leftIcon={<Eye className="w-4 h-4" />}>
              Preview Data
            </Button>
            <Button variant="secondary" onClick={() => downloadTemplate()}
              leftIcon={<Download className="w-4 h-4" />}>
              Download Template
            </Button>
          </div>
        </div>

        {/* Preview results */}
        {stats && (
          <div className="space-y-6">
            {/* Summary stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="card p-4">
                <p className="text-xs text-slate-500">Total Rows</p>
                <p className="text-2xl font-bold text-slate-900">{stats.totalRows}</p>
              </div>
              <div className="card p-4">
                <p className="text-xs text-slate-500">Valid</p>
                <p className="text-2xl font-bold text-green-600">{stats.validRows}</p>
              </div>
              <div className="card p-4">
                <p className="text-xs text-slate-500">Warnings</p>
                <p className="text-2xl font-bold text-amber-600">{stats.warnings}</p>
              </div>
              <div className="card p-4">
                <p className="text-xs text-slate-500">Errors</p>
                <p className="text-2xl font-bold text-red-600">{stats.errors}</p>
              </div>
            </div>

            {/* Success message */}
            {stats.errors === 0 && (
              <div className="card p-4 bg-green-50 border border-green-200">
                <div className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-green-600" />
                  <p className="text-sm font-medium text-green-800">
                    All {stats.validRows} properties are ready to import
                  </p>
                </div>
              </div>
            )}

            {/* Property previews */}
            {preview?.properties?.length > 0 && (
              <div className="card overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900">Preview ({Math.min(preview.properties.length, 10)} of {preview.properties.length})</h3>
                </div>
                <div className="table-scroll-mobile">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="text-left px-4 py-3 font-medium text-slate-600">Address</th>
                        <th className="text-left px-4 py-3 font-medium text-slate-600">Type</th>
                        <th className="text-left px-4 py-3 font-medium text-slate-600">Beds</th>
                        <th className="text-left px-4 py-3 font-medium text-slate-600">Price</th>
                        <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.properties.slice(0, 10).map((p: any, i: number) => (
                        <tr key={i} className="border-b border-slate-50">
                          <td className="px-4 py-3 text-slate-900">{p.address || p.line1}</td>
                          <td className="px-4 py-3 text-slate-600">{p.propertyType}</td>
                          <td className="px-4 py-3 text-slate-600">{p.bedrooms}</td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            £{p.price?.toLocaleString()}{p.listingType === 'rent' ? '/mo' : ''}
                          </td>
                          <td className="px-4 py-3">
                            {p.errors?.length > 0 ? (
                              <Badge color="red">Error</Badge>
                            ) : p.warnings?.length > 0 ? (
                              <Badge color="amber">Warning</Badge>
                            ) : (
                              <Badge color="green">Valid</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Error details */}
            {preview?.errors?.length > 0 && (
              <div className="card p-5">
                <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-500" /> Errors
                </h3>
                <div className="space-y-2">
                  {preview.errors.slice(0, 20).map((e: any, i: number) => (
                    <div key={i} className="flex items-start gap-3 text-sm py-2 border-b border-slate-100 last:border-0">
                      <span className="text-xs font-mono text-slate-400 shrink-0">Row {e.row}</span>
                      <span className="text-red-700">{e.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Import button */}
            {stats.errors === 0 && stats.validRows > 0 && (
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  onClick={() => (agencyId ? importMut.mutate() : toast.error('Agency not found'))}
                  loading={importMut.isPending}
                  leftIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Import {stats.validRows} Properties
                </Button>
              </div>
            )}
          </div>
        )}

        {!preview && (
          <EmptyState icon={<FileText className="w-6 h-6" />} title="Upload a property file"
            description="Download our template, fill in your property data, then upload to bulk import" />
        )}
      </div>
    </DashboardShell>
  );
}
