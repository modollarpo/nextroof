'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft, Save, Send, Clock, Image, Tag,
  Video, Upload,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import {
  getContentPost, createContentPost, updateContentPost,
  publishContentPost, scheduleContentPost, uploadContentImage,
  uploadContentImageWithProgress,
} from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';

const CATEGORIES = [
  'AI & PropTech', 'Legislation', 'Finance', 'Compliance',
  'Company News', 'Market Insights', 'How-To Guides', 'Product Updates',
];

function slugify(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 120);
}

export default function AdminContentEditPage() {
  const user = useAuthStore(s => s.user);
  const router = useRouter();
  const params = useParams();
  const qc = useQueryClient();
  const isNew = !params.id || params.id === 'new';
  const postId = isNew ? null : (params.id as string);

  const [form, setForm] = useState({
    title: '', slug: '', excerpt: '', body: '', coverImageUrl: '',
    category: 'Company News', tags: [] as string[], status: 'draft',
    seoTitle: '', seoDescription: '', seoKeywords: [] as string[],
    featured: false, svgContent: '',
  });
  const [tagInput, setTagInput] = useState('');
  const [seoKeyInput, setSeoKeyInput] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const { data: existing, isLoading: loadingExisting } = useQuery({
    queryKey: ['content-post', postId],
    queryFn: () => getContentPost(postId!),
    enabled: !!postId,
  });

  useEffect(() => {
    if (existing) {
      setForm({
        title: existing.title || '',
        slug: existing.slug || '',
        excerpt: existing.excerpt || '',
        body: existing.body || '',
        coverImageUrl: existing.coverImageUrl || '',
        category: existing.category || 'Company News',
        tags: existing.tags || [],
        status: existing.status || 'draft',
        seoTitle: existing.seoTitle || '',
        seoDescription: existing.seoDescription || '',
        seoKeywords: existing.seoKeywords || [],
        featured: existing.featured || false,
        svgContent: existing.svgContent || '',
      });
    }
  }, [existing]);

  const createMut = useMutation({
    mutationFn: (data: any) => createContentPost(data),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['content-posts'] });
      toast.success('Post created');
      router.push(`/dashboard/admin/content/${res.id}`);
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to create'),
  });

  const updateMut = useMutation({
    mutationFn: (data: any) => updateContentPost(postId!, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['content-posts'] });
      qc.invalidateQueries({ queryKey: ['content-post', postId] });
      toast.success('Post saved');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save'),
  });

  const publishMut = useMutation({
    mutationFn: () => publishContentPost(postId!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['content-posts'] });
      qc.invalidateQueries({ queryKey: ['content-post', postId] });
      setForm(f => ({ ...f, status: 'published' }));
      toast.success('Post published');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to publish'),
  });

  const scheduleMut = useMutation({
    mutationFn: () => scheduleContentPost(postId!, scheduleDate),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['content-posts'] });
      qc.invalidateQueries({ queryKey: ['content-post', postId] });
      setForm(f => ({ ...f, status: 'scheduled' }));
      setShowSchedule(false);
      toast.success('Post scheduled');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to schedule'),
  });

  const insertAtCursor = useCallback((text: string) => {
    const el = bodyRef.current;
    if (!el) {
      setForm(f => ({ ...f, body: f.body + '\n\n' + text }));
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = form.body.slice(0, start);
    const after = form.body.slice(end);
    const needsNewline = before.length > 0 && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
    const newBody = before + needsNewline + text + '\n\n' + after;
    setForm(f => ({ ...f, body: newBody }));
    setTimeout(() => {
      el.focus();
      const pos = start + needsNewline.length + text.length + 2;
      el.setSelectionRange(pos, pos);
    }, 0);
  }, [form.body]);

  const validateFile = (file: File): boolean => {
    if (file.size > 20 * 1024 * 1024) {
      toast.error('File too large — max 20 MB');
      return false;
    }
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      toast.error('Only images and videos are allowed');
      return false;
    }
    return true;
  };

  const handleMediaUpload = async (file: File, type: 'image' | 'video') => {
    if (!validateFile(file)) return;
    setMediaUploading(true);
    setUploadProgress(0);
    try {
      const { url } = await uploadContentImageWithProgress(file, setUploadProgress);
      const markdown = type === 'image' ? `![${file.name}](${url})` : `[video](${url})`;
      insertAtCursor(markdown);
      toast.success(`${type === 'image' ? 'Image' : 'Video'} inserted`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Upload failed');
    } finally {
      setMediaUploading(false);
      setUploadProgress(0);
    }
  };

  const handleBodyDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    await handleMediaUpload(file, type);
  }, []);

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) {
    return <DashboardShell><div className="p-20 text-center text-slate-500">Access denied</div></DashboardShell>;
  }

  if (!isNew && loadingExisting) {
    return <DashboardShell title="Edit Post"><div className="flex justify-center py-20"><Spinner /></div></DashboardShell>;
  }

  const handleSave = () => {
    if (!form.title.trim()) return toast.error('Title is required');
    if (!form.body.trim()) return toast.error('Body is required');
    const payload = { ...form, slug: form.slug || slugify(form.title) };
    if (isNew) {
      createMut.mutate(payload);
    } else {
      updateMut.mutate(payload);
    }
  };

  const handlePublish = () => {
    if (!postId) return toast.error('Save the post first');
    publishMut.mutate();
  };

  const handleSchedule = () => {
    if (!postId) return toast.error('Save the post first');
    if (!scheduleDate) return toast.error('Pick a date and time');
    scheduleMut.mutate();
  };

  const addTag = (type: 'tags' | 'seoKeywords', input: string, setInput: (v: string) => void) => {
    if (!input.trim()) return;
    const val = input.trim();
    setForm(f => ({ ...f, [type]: [...f[type], val] }));
    setInput('');
  };

  const removeTag = (type: 'tags' | 'seoKeywords', idx: number) => {
    setForm(f => ({ ...f, [type]: f[type].filter((_: any, i: number) => i !== idx) }));
  };

  const handleTitleChange = (val: string) => {
    setForm(f => ({
      ...f,
      title: val,
      slug: slugify(val),
    }));
  };

  return (
    <DashboardShell title={isNew ? 'New Post' : 'Edit Post'} subtitle={isNew ? 'Create a new blog post' : `Editing: ${form.title}`}>
      <div className="px-4 lg:px-6 py-6 max-w-[1200px] mx-auto space-y-5">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <button onClick={() => router.push('/dashboard/admin/content')}
            className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to posts
          </button>
          <div className="flex items-center gap-2">
            {form.status === 'draft' && postId && (
              <>
                <button onClick={() => setShowSchedule(!showSchedule)}
                  className="btn-secondary flex items-center gap-2 text-sm">
                  <Clock className="w-4 h-4" />
                  Schedule
                </button>
                <button onClick={handlePublish} disabled={publishMut.isPending}
                  className="btn-primary flex items-center gap-2 text-sm">
                  <Send className="w-4 h-4" />
                  Publish Now
                </button>
              </>
            )}
            <button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}
              className="btn-secondary flex items-center gap-2 text-sm">
              <Save className="w-4 h-4" />
              {createMut.isPending || updateMut.isPending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        {/* Schedule bar */}
        {showSchedule && (
          <div className="card p-4 flex items-center gap-3">
            <Clock className="w-5 h-5 text-blue-500" />
            <input type="datetime-local" value={scheduleDate} onChange={e => setScheduleDate(e.target.value)}
              className="input flex-1" />
            <button onClick={handleSchedule} disabled={scheduleMut.isPending}
              className="btn-primary text-sm">
              {scheduleMut.isPending ? 'Scheduling...' : 'Confirm Schedule'}
            </button>
            <button onClick={() => setShowSchedule(false)} className="text-slate-500 hover:text-slate-600 text-sm">
              Cancel
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Title */}
            <div className="card p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
                <input type="text" value={form.title} onChange={e => handleTitleChange(e.target.value)}
                  placeholder="Enter post title..."
                  className="input text-lg font-medium" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Slug</label>
                <input type="text" value={form.slug} onChange={e => setForm(f => ({ ...f, slug: e.target.value }))}
                  placeholder="auto-generated-slug"
                  className="input text-sm font-mono" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Excerpt</label>
                <textarea value={form.excerpt} onChange={e => setForm(f => ({ ...f, excerpt: e.target.value }))}
                  placeholder="Brief summary of the post..."
                  rows={2} className="input resize-none" />
              </div>
            </div>

            {/* Body */}
            <div className="card p-5">
              <label className="block text-sm font-medium text-slate-700 mb-2">Body Content</label>
              
              {/* Media Toolbar */}
              <div className="flex items-center gap-2 mb-3 p-2 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-xs text-slate-500 font-medium mr-1">Insert:</span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white border border-slate-200 hover:border-teal-400 hover:bg-teal-50 cursor-pointer transition-colors">
                  <Image className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                  Image
                  <input type="file" accept="image/*" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleMediaUpload(f, 'image'); e.target.value = ''; }} />
                </label>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white border border-slate-200 hover:border-teal-400 hover:bg-teal-50 cursor-pointer transition-colors">
                  <Video className="w-3.5 h-3.5 text-teal-600" />
                  Video
                  <input type="file" accept="video/*" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleMediaUpload(f, 'video'); e.target.value = ''; }} />
                </label>
                {mediaUploading && (
                  <div className="flex items-center gap-2 ml-2">
                    <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-teal-500 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }} />
                    </div>
                    <span className="text-xs text-slate-500">{uploadProgress}%</span>
                  </div>
                )}
              </div>

              {/* Body Textarea with Drag-and-Drop */}
              <div className="relative"
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleBodyDrop}>
                {dragOver && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-teal-400 bg-teal-50/90 pointer-events-none">
                    <div className="text-center">
                      <Upload className="w-8 h-8 text-teal-500 mx-auto mb-2" />
                      <p className="text-sm font-medium text-teal-700">Drop image or video to insert</p>
                    </div>
                  </div>
                )}
                <textarea ref={bodyRef} value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                  placeholder="Write your post content here... Drag & drop images or videos anywhere."
                  rows={20}
                  className="input resize-y min-h-[400px] font-mono text-sm leading-relaxed" />
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Use blank lines for paragraphs. Embed images with <code>![alt text](image-url)</code> and videos with <code>[video](video-url)</code>. Or use the buttons above to upload directly.
              </p>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Status */}
            <div className="card p-5">
              <h3 className="text-sm font-medium text-slate-700 mb-3">Status</h3>
              <div className="flex items-center gap-2">
                <span className={`inline-flex text-xs font-medium px-3 py-1 rounded-full border ${
                  form.status === 'published' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                  form.status === 'scheduled' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                  form.status === 'archived' ? 'bg-slate-50 text-slate-500 border-slate-200' :
                  'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                  {form.status.charAt(0).toUpperCase() + form.status.slice(1)}
                </span>
                {existing?.publishedAt && (
                  <span className="text-xs text-slate-500">
                    Published {new Date(existing.publishedAt).toLocaleDateString('en-GB')}
                  </span>
                )}
              </div>
            </div>

            {/* Cover Image */}
            <div className="card p-5">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                <Image className="w-4 h-4 inline mr-1" aria-hidden="true" />
                Cover Image
              </label>
              {form.coverImageUrl ? (
                <div className="relative">
                  <div className="aspect-video rounded-lg overflow-hidden bg-slate-100">
                    <img src={form.coverImageUrl} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => setForm(f => ({ ...f, coverImageUrl: '' }))}
                      className="text-xs text-red-500 hover:text-red-700 font-medium">Remove</button>
                    <label className="text-xs text-teal-600 hover:text-teal-700 font-medium cursor-pointer">
                      Replace
                      <input type="file" accept="image/*,video/*" className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploading(true);
                          try {
                            const { url } = await uploadContentImage(file);
                            setForm(f => ({ ...f, coverImageUrl: url }));
                          } catch { toast.error('Upload failed'); }
                          finally { setUploading(false); }
                        }} />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full aspect-video rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 hover:border-teal-400 hover:bg-teal-50/30 transition-colors cursor-pointer">
                  <input type="file" accept="image/*,video/*" className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      try {
                        const { url } = await uploadContentImage(file);
                        setForm(f => ({ ...f, coverImageUrl: url }));
                      } catch { toast.error('Upload failed'); }
                      finally { setUploading(false); }
                    }} />
                  {uploading ? (
                    <span className="text-sm text-slate-500">Uploading...</span>
                  ) : (
                    <>
                      <Image className="w-8 h-8 text-slate-300 mb-2" aria-hidden="true" />
                      <span className="text-sm text-slate-500 font-medium">Click to upload cover image</span>
                      <span className="text-xs text-slate-500 mt-1">JPG, PNG, WebP or MP4 — max 20 MB</span>
                    </>
                  )}
                </label>
              )}
            </div>

            {/* SVG Content */}
            <div className="card p-5">
              <label className="block text-sm font-medium text-slate-700 mb-2">SVG Content</label>
              <textarea value={form.svgContent} onChange={e => setForm(f => ({ ...f, svgContent: e.target.value }))}
                placeholder="Paste SVG markup here..."
                rows={8} className="input text-xs font-mono resize-y" />
              {form.svgContent && (
                <div className="mt-3 aspect-square rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center p-4"
                  dangerouslySetInnerHTML={{ __html: form.svgContent }} />
              )}
            </div>

            {/* Category */}
            <div className="card p-5">
              <label className="block text-sm font-medium text-slate-700 mb-2">Category</label>
              <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="input text-sm">
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* Tags */}
            <div className="card p-5">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                <Tag className="w-4 h-4 inline mr-1" />
                Tags
              </label>
              <div className="flex gap-2 mb-2">
                <input type="text" value={tagInput} onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag('tags', tagInput, setTagInput); } }}
                  placeholder="Add tag..."
                  className="input text-sm flex-1" />
                <button onClick={() => addTag('tags', tagInput, setTagInput)}
                  className="btn-secondary text-xs px-3">Add</button>
              </div>
              <div className="flex flex-wrap gap-1">
                {form.tags.map((t: string, i: number) => (
                  <span key={i} className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
                    {t}
                    <button onClick={() => removeTag('tags', i)} className="text-slate-500 hover:text-red-500">&times;</button>
                  </span>
                ))}
              </div>
            </div>

            {/* Featured */}
            <div className="card p-5">
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.featured}
                  onChange={e => setForm(f => ({ ...f, featured: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500" />
                <span className="text-sm font-medium text-slate-700">Featured Post</span>
              </label>
              <p className="text-xs text-slate-500 mt-1">Featured posts appear at the top of the blog</p>
            </div>

            {/* SEO */}
            <div className="card p-5 space-y-3">
              <h3 className="text-sm font-medium text-slate-700">SEO Settings</h3>
              <div>
                <label className="block text-xs text-slate-500 mb-1">SEO Title</label>
                <input type="text" value={form.seoTitle} onChange={e => setForm(f => ({ ...f, seoTitle: e.target.value }))}
                  placeholder="Override title for search engines..."
                  className="input text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Meta Description</label>
                <textarea value={form.seoDescription} onChange={e => setForm(f => ({ ...f, seoDescription: e.target.value }))}
                  placeholder="Search engine description..."
                  rows={3} className="input text-sm resize-none" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">SEO Keywords</label>
                <div className="flex gap-2 mb-2">
                  <input type="text" value={seoKeyInput} onChange={e => setSeoKeyInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag('seoKeywords', seoKeyInput, setSeoKeyInput); } }}
                    placeholder="Add keyword..."
                    className="input text-sm flex-1" />
                  <button onClick={() => addTag('seoKeywords', seoKeyInput, setSeoKeyInput)}
                    className="btn-secondary text-xs px-3">Add</button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {form.seoKeywords.map((k: string, i: number) => (
                    <span key={i} className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-600 px-2 py-1 rounded-full">
                      {k}
                      <button onClick={() => removeTag('seoKeywords', i)} className="text-blue-400 hover:text-red-500">&times;</button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
