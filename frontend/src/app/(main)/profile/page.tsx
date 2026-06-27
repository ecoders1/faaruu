'use client';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';

const profileSchema = z.object({
  fullName: z.string().min(2, 'At least 2 characters').max(100).trim(),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number')
    .optional()
    .or(z.literal('')),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Required'),
    newPassword: z
      .string()
      .min(8)
      .regex(/[A-Z]/, 'Needs uppercase')
      .regex(/[a-z]/, 'Needs lowercase')
      .regex(/[0-9]/, 'Needs a number')
      .regex(/[@$!%*?&_\-#]/, 'Needs a special character'),
    confirmNewPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  });

type ProfileForm = z.infer<typeof profileSchema>;
type PwForm = z.infer<typeof passwordSchema>;

export default function ProfilePage() {
  const router = useRouter();
  const { user, updateUser } = useAuth();

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: user?.fullName ?? '',
      phone: user?.phone ?? '',
    },
  });

  const pwForm = useForm<PwForm>({ resolver: zodResolver(passwordSchema) });

  const onProfile = async (data: ProfileForm) => {
    try {
      const res = await api.patch('/auth/me', data);
      updateUser(res.data.data.user);
      toast.success('Profile updated');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Update failed';
      toast.error(msg);
    }
  };

  const onPassword = async (data: PwForm) => {
    try {
      await api.post('/auth/change-password', data);
      toast.success('Password changed – please sign in again');
      pwForm.reset();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to change password';
      toast.error(msg);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-apostolic-dark/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-700 dark:text-gray-200" />
          </button>
          <h1 className="font-bold text-gray-900 dark:text-white">Edit Profile</h1>
        </div>
      </div>

      <div className="px-4 py-5 space-y-6 max-w-lg mx-auto">
        {/* Avatar */}
        <div className="flex justify-center">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-xl">
            <span className="text-white font-bold text-3xl">
              {user?.fullName?.[0]?.toUpperCase() ?? 'A'}
            </span>
          </div>
        </div>

        {/* Profile form */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5">
          <h2 className="font-bold text-gray-900 dark:text-white mb-4">Personal Info</h2>
          <form onSubmit={profileForm.handleSubmit(onProfile)} className="space-y-4">
            <Input
              label="Full Name"
              error={profileForm.formState.errors.fullName?.message}
              {...profileForm.register('fullName')}
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Email</label>
              <input
                disabled
                value={user?.email ?? ''}
                className="input-field opacity-60 cursor-not-allowed"
              />
            </div>
            <Input
              label="Phone (optional)"
              type="tel"
              placeholder="+251912345678"
              error={profileForm.formState.errors.phone?.message}
              {...profileForm.register('phone')}
            />
            <Button
              type="submit"
              className="w-full"
              loading={profileForm.formState.isSubmitting}
            >
              Save Changes
            </Button>
          </form>
        </div>

        {/* Change password */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5">
          <h2 className="font-bold text-gray-900 dark:text-white mb-4">Change Password</h2>
          <form onSubmit={pwForm.handleSubmit(onPassword)} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              error={pwForm.formState.errors.currentPassword?.message}
              {...pwForm.register('currentPassword')}
            />
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              hint="Min 8 chars, uppercase, lowercase, number & special char"
              error={pwForm.formState.errors.newPassword?.message}
              {...pwForm.register('newPassword')}
            />
            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              error={pwForm.formState.errors.confirmNewPassword?.message}
              {...pwForm.register('confirmNewPassword')}
            />
            <Button
              type="submit"
              variant="secondary"
              className="w-full"
              loading={pwForm.formState.isSubmitting}
            >
              Change Password
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
