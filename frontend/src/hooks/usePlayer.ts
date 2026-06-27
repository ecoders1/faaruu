'use client';
import { useEffect, useRef, useCallback } from 'react';
import { usePlayerStore } from '@/store/playerStore';
import { getAudioUrl } from '@/lib/utils';
import { getAudioBlob } from '@/store/offlineStore';
import { useUpdatePosition } from './useSongs';

// Singleton audio element
let audioElement: HTMLAudioElement | null = null;

function getAudio(): HTMLAudioElement {
  if (typeof window === 'undefined') return {} as HTMLAudioElement;
  if (!audioElement) {
    audioElement = new Audio();
    audioElement.preload = 'metadata';
  }
  return audioElement;
}

export function usePlayer() {
  const store = usePlayerStore();
  const { mutate: savePosition } = useUpdatePosition();
  const positionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Load song into audio element when currentSong changes ──
  useEffect(() => {
    if (!store.currentSong) return;

    const audio = getAudio();
    const song = store.currentSong;

    async function loadSong() {
      // Try offline blob first
      try {
        const blob = await getAudioBlob(song.id);
        if (blob) {
          const url = URL.createObjectURL(blob);
          audio.src = url;
        } else {
          audio.src = getAudioUrl(song.audioUrl);
        }
      } catch {
        audio.src = getAudioUrl(song.audioUrl);
      }

      audio.playbackRate = store.playbackSpeed;
      audio.volume = store.isMuted ? 0 : store.volume;

      if (store.isPlaying) {
        audio.play().catch(() => {
          store.setIsPlaying(false);
        });
      }
    }

    loadSong();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.currentSong?.id]);

  // ── Play / Pause control ──
  useEffect(() => {
    const audio = getAudio();
    if (!audio.src) return;

    if (store.isPlaying) {
      audio.play().catch(() => store.setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [store.isPlaying]);

  // ── Volume / mute ──
  useEffect(() => {
    const audio = getAudio();
    audio.volume = store.isMuted ? 0 : store.volume;
  }, [store.volume, store.isMuted]);

  // ── Playback speed ──
  useEffect(() => {
    const audio = getAudio();
    audio.playbackRate = store.playbackSpeed;
  }, [store.playbackSpeed]);

  // ── Seek ──
  const lastSeekRef = useRef<number>(-1);
  useEffect(() => {
    if (lastSeekRef.current === store.currentTime) return;
    const audio = getAudio();
    if (Math.abs(audio.currentTime - store.currentTime) > 1) {
      audio.currentTime = store.currentTime;
    }
  }, [store.currentTime]);

  // ── Audio event listeners ──
  useEffect(() => {
    const audio = getAudio();

    const onTimeUpdate = () => {
      lastSeekRef.current = audio.currentTime;
      store.setCurrentTime(audio.currentTime);
    };
    const onDurationChange = () => store.setDuration(audio.duration || 0);
    const onEnded = () => {
      if (store.repeatMode === 'one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        store.next();
      }
    };
    const onPause = () => store.setIsPlaying(false);
    const onPlay = () => store.setIsPlaying(true);
    const onError = () => store.setIsPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('error', onError);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Media Session API ──
  useEffect(() => {
    if (!('mediaSession' in navigator) || !store.currentSong) return;

    const song = store.currentSong;
    const artwork = song.coverImage
      ? [{ src: getAudioUrl(song.coverImage), sizes: '512x512', type: 'image/png' }]
      : [];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist?.name || song.group?.name || 'Apostolic Songs',
      album: song.album?.title || 'Apostolic Songs Afaan Oromo',
      artwork,
    });

    navigator.mediaSession.setActionHandler('play', () => store.resume());
    navigator.mediaSession.setActionHandler('pause', () => store.pause());
    navigator.mediaSession.setActionHandler('nexttrack', () => store.next());
    navigator.mediaSession.setActionHandler('previoustrack', () => store.prev());
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) store.seek(details.seekTime);
    });
  }, [store.currentSong]);

  // ── Save playback position every 10s ──
  useEffect(() => {
    if (positionTimerRef.current) clearInterval(positionTimerRef.current);

    if (store.isPlaying && store.currentSong) {
      positionTimerRef.current = setInterval(() => {
        const { currentSong, currentTime } = usePlayerStore.getState();
        if (currentSong && currentTime > 5) {
          savePosition({ songId: currentSong.id, position: Math.floor(currentTime) });
        }
      }, 10000);
    }

    return () => {
      if (positionTimerRef.current) clearInterval(positionTimerRef.current);
    };
  }, [store.isPlaying, store.currentSong?.id]);

  // ── Sleep timer ──
  useEffect(() => {
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);

    if (store.sleepTimerMinutes) {
      sleepTimerRef.current = setTimeout(
        () => {
          store.pause();
          store.setSleepTimer(null);
        },
        store.sleepTimerMinutes * 60 * 1000,
      );
    }

    return () => {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    };
  }, [store.sleepTimerMinutes]);

  const handleSeek = useCallback(
    (time: number) => {
      const audio = getAudio();
      audio.currentTime = time;
      store.seek(time);
    },
    [],
  );

  return {
    ...store,
    seek: handleSeek,
    audioElement: typeof window !== 'undefined' ? getAudio() : null,
  };
}
