// ─────────────────────────────────────────────
// Enums (mirrors Prisma schema)
// ─────────────────────────────────────────────

export type UserRole = 'SUPERADMIN' | 'ADMIN' | 'MODERATOR' | 'ARTIST' | 'USER';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
export type ContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'PENDING_REVIEW';
export type Visibility = 'PUBLIC' | 'PRIVATE' | 'UNLISTED';
export type Language = 'AFAAN_OROMO' | 'AMHARIC' | 'ENGLISH' | 'TIGRINYA';
export type SongCategory =
  | 'WORSHIP'
  | 'PRAISE'
  | 'HYMN'
  | 'GOSPEL'
  | 'PRAYER'
  | 'DEVOTIONAL'
  | 'CHRISTMAS'
  | 'EASTER'
  | 'OTHER';
export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'NEW_SONG' | 'NEW_ALBUM' | 'SYSTEM';
export type Platform = 'FACEBOOK' | 'INSTAGRAM' | 'YOUTUBE' | 'TWITTER' | 'TELEGRAM' | 'TIKTOK' | 'WEBSITE';
export type RepeatMode = 'none' | 'one' | 'all';
export type Theme = 'system' | 'light' | 'dark';

// ─────────────────────────────────────────────
// Core Models
// ─────────────────────────────────────────────

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  status: UserStatus;
  language: Language;
  profilePhoto?: string | null;
  emailVerified: boolean;
  deviceId?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    favorites: number;
    playlists: number;
    downloads: number;
  };
}

export interface Artist {
  id: string;
  name: string;
  bio?: string | null;
  image?: string | null;
  language: Language;
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
  _count?: {
    songs: number;
    albums: number;
  };
}

export interface Group {
  id: string;
  name: string;
  image?: string | null;
  description?: string | null;
  language: Language;
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
  _count?: {
    songs: number;
    albums: number;
  };
}

export interface Album {
  id: string;
  title: string;
  artistId?: string | null;
  artist?: Artist | null;
  groupId?: string | null;
  group?: Group | null;
  coverImage?: string | null;
  year?: number | null;
  language: Language;
  description?: string | null;
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
  _count?: {
    songs: number;
  };
}

export interface Lyric {
  id: string;
  songId: string;
  content: string;
  language: Language;
  createdAt: string;
  updatedAt: string;
}

export interface Song {
  id: string;
  title: string;
  artistId?: string | null;
  artist?: Artist | null;
  groupId?: string | null;
  group?: Group | null;
  albumId?: string | null;
  album?: Album | null;
  audioUrl: string;
  audioSize?: number | null;
  audioDuration?: number | null;
  audioFormat?: string | null;
  coverImage?: string | null;
  duration: number;
  trackNumber?: number | null;
  category: SongCategory;
  language: Language;
  year?: number | null;
  tags: string[];
  visibility: Visibility;
  status: ContentStatus;
  playCount: number;
  downloadCount: number;
  lyrics?: Lyric[];
  isFavorite?: boolean;
  isDownloaded?: boolean;
  uploadedAt: string;
  updatedAt: string;
}

export interface Playlist {
  id: string;
  userId: string;
  name: string;
  description?: string | null;
  coverImage?: string | null;
  isPublic: boolean;
  songs?: PlaylistSong[];
  createdAt: string;
  updatedAt: string;
  _count?: {
    songs: number;
  };
}

export interface PlaylistSong {
  id: string;
  playlistId: string;
  songId: string;
  song: Song;
  order: number;
  addedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  link?: string | null;
  createdAt: string;
}

export interface SocialMedia {
  id: string;
  platform: Platform;
  url: string;
  handle?: string | null;
  isActive: boolean;
  updatedAt: string;
}

export interface Setting {
  id: string;
  key: string;
  value: string;
  category: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: string;
  userId: string;
  songId: string;
  song: Song;
  position: number;
  playedAt: string;
}

// ─────────────────────────────────────────────
// API Response wrappers
// ─────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: {
    items: T[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

// ─────────────────────────────────────────────
// Form types
// ─────────────────────────────────────────────

export interface LoginForm {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterForm {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  language?: Language;
}

export interface ForgotPasswordForm {
  email: string;
}

export interface ResetPasswordForm {
  token: string;
  password: string;
  confirmPassword: string;
}

export interface ChangePasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

// ─────────────────────────────────────────────
// Query / filter types
// ─────────────────────────────────────────────

export interface SongFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: SongCategory;
  language?: Language;
  artistId?: string;
  groupId?: string;
  albumId?: string;
  status?: ContentStatus;
  visibility?: Visibility;
}

export interface AdminStats {
  totalUsers: number;
  totalSongs: number;
  totalArtists: number;
  totalGroups: number;
  totalPlaylists: number;
  totalDownloads: number;
  totalPlays: number;
  newUsersToday: number;
  newSongsToday: number;
}
