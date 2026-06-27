'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Button } from '@/components/ui/Button';
import type { Setting } from '@/types';

export default function AdminSettingsPage() {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, string>>({});

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: async () => {
      const res = await api.get<{ success: boolean; data: { settings: Setting[] } }>('/admin/settings');
      return res.data.data.settings;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const toSave = Object.entries(edits).map(([key, value]) => ({ key, value }));
      await api.put('/admin/settings', { settings: toSave });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'settings'] });
      setEdits({});
      toast.success('Settings saved');
    },
    onError: () => toast.error('Failed to save settings'),
  });

  const getValue = (s: Setting) => edits[s.key] ?? s.value;
  const hasChanges = Object.keys(edits).length > 0;

  if (isLoading) return <div className="p-6 flex justify-center"><LoadingSpinner size="lg" /></div>;

  const grouped = (settings ?? []).reduce<Record<string, Setting[]>>((acc, s) => {
    (acc[s.category] ??= []).push(s);
    return acc;
  }, {});

  return (
    <div className="p-6 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        {hasChanges && (
          <Button
            leftIcon={<Save className="w-4 h-4" />}
            loading={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            Save Changes
          </Button>
        )}
      </div>

      <div className="space-y-6">
        {Object.entries(grouped).map(([category, items]) => (
          <div key={category} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wide mb-4">
              {category}
            </h2>
            <div className="space-y-4">
              {items.map((s) => (
                <div key={s.key}>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">{s.key}</label>
                  <input
                    value={getValue(s)}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [s.key]: e.target.value }))}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}

        {!settings?.length && (
          <div className="text-center py-12">
            <p className="text-gray-500">No settings configured yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
