'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Upload, Music } from 'lucide-react';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import type { Artist, Group, Album, ApiResponse } from '@/types';

const schema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  artistId: z.string().optional(),
  groupId: z.string().optional(),
  albumId: z.string().optional(),
  category: z.string().optional(),
  language: z.string().optional(),
  year: z.string().optional(),
  visibility: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function UploadSongPage() {
  const router = useRouter();
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { category: 'WORSHIP', language: 'AFAAN_OROMO', visibility: 'PUBLIC' },
  });

  const { data: artists } = useQuery({
    queryKey: ['upload', 'artists'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Artist[] }>>('/artists?limit=100');
      return res.data.data.items;
    },
  });

  const { data: groups } = useQuery({
    queryKey: ['upload', 'groups'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Group[] }>>('/artists/groups?limit=100');
      return res.data.data.items;
    },
  });

  const { data: albums } = useQuery({
    queryKey: ['upload', 'albums'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Album[] }>>('/albums?limit=100');
      return res.data.data.items;
    },
  });

  const onSubmit = async (data: FormData) => {
    if (!audioFile) { toast.error('Please select an audio file'); return; }

    setUploading(true);
    const fd = new FormData();
    fd.append('audio', audioFile);
    if (coverFile) fd.append('coverImage', coverFile);
    Object.entries(data).forEach(([k, v]) => { if (v) fd.append(k, v); });

    try {
      await api.post('/songs', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Song uploaded successfully');
      router.push('/admin/songs');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Upload failed';
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-6 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="p-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-2xl font-bold text-white">Upload Song</h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Audio file */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Audio File *</label>
          <label className={`flex items-center gap-3 p-4 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
            audioFile ? 'border-primary-500 bg-primary-500/5' : 'border-gray-700 hover:border-gray-600 bg-gray-900'
          }`}>
            <Music className="w-5 h-5 text-gray-400" />
            <span className="text-sm text-gray-300">
              {audioFile ? audioFile.name : 'Click to select MP3, WAV, OGG, FLAC, AAC'}
            </span>
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        {/* Cover image */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Cover Image (optional)</label>
          <label className={`flex items-center gap-3 p-4 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
            coverFile ? 'border-primary-500 bg-primary-500/5' : 'border-gray-700 hover:border-gray-600 bg-gray-900'
          }`}>
            <Upload className="w-5 h-5 text-gray-400" />
            <span className="text-sm text-gray-300">
              {coverFile ? coverFile.name : 'Click to select JPG, PNG, WebP'}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
          <Input
            label="Title *"
            placeholder="Song title"
            error={errors.title?.message}
            className="bg-gray-800 border-gray-700 text-white"
            {...register('title')}
          />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Artist</label>
              <select className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" {...register('artistId')}>
                <option value="">None</option>
                {artists?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Group</label>
              <select className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" {...register('groupId')}>
                <option value="">None</option>
                {groups?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Album</label>
            <select className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" {...register('albumId')}>
              <option value="">None</option>
              {albums?.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Category</label>
              <select className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" {...register('category')}>
                {['WORSHIP','PRAISE','HYMN','GOSPEL','PRAYER','DEVOTIONAL','CHRISTMAS','EASTER','OTHER'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Language</label>
              <select className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" {...register('language')}>
                {['AFAAN_OROMO','AMHARIC','ENGLISH','TIGRINYA'].map((l) => (
                  <option key={l} value={l}>{l.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Year"
              type="number"
              placeholder={new Date().getFullYear().toString()}
              className="bg-gray-800 border-gray-700 text-white"
              {...register('year')}
            />
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Visibility</label>
              <select className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" {...register('visibility')}>
                <option value="PUBLIC">Public</option>
                <option value="PRIVATE">Private</option>
                <option value="UNLISTED">Unlisted</option>
              </select>
            </div>
          </div>
        </div>

        <Button type="submit" className="w-full" size="lg" loading={uploading} leftIcon={<Upload className="w-4 h-4" />}>
          Upload Song
        </Button>
      </form>
    </div>
  );
}
