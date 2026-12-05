import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, mediaUrl, streamUrl } from '../api.js';

const PlayerContext = createContext(null);
export const usePlayer = () => useContext(PlayerContext);

export function PlayerProvider({ children }) {
  const audioRef = useRef(null);
  if (!audioRef.current) {
    audioRef.current = new Audio();
    audioRef.current.preload = 'metadata';
  }
  const audio = audioRef.current;

  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(() => Number(localStorage.getItem('volume') ?? 0.8));
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off');
  const [playsVersion, setPlaysVersion] = useState(0);
  const [error, setError] = useState('');

  const current = queue[index] || null;

  const state = useRef({});
  state.current = { queue, index, shuffle, repeat };

  const loadAndPlay = useCallback(
    (song) => {
      setError('');
      audio.src = streamUrl(song.streamUrl);
      setTime(0);
      setDuration(song.duration || 0);
      audio.play().catch((e) => { if (e?.name !== 'AbortError') setPlaying(false); });
      api
        .post(`/songs/${song._id}/play`)
        .then(() => setPlaysVersion((v) => v + 1))
        .catch(() => { });
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: song.title,
          artist: song.artist,
          album: song.album?.title || '',
          artwork: song.coverUrl
            ? [{ src: mediaUrl(song.coverUrl), sizes: '512x512' }]
            : [],
        });
      }
    },
    [audio]
  );

  const goTo = useCallback(
    (i, q = state.current.queue) => {
      if (!q[i]) return;
      setIndex(i);
      loadAndPlay(q[i]);
    },
    [loadAndPlay]
  );

  const next = useCallback(
    (auto = false) => {
      const { queue: q, index: i, shuffle: sh, repeat: rp } = state.current;
      if (!q.length) return;
      if (auto && rp === 'one') {
        audio.currentTime = 0;
        audio.play();
        return;
      }
      if (sh && q.length > 1) {
        let n;
        do n = Math.floor(Math.random() * q.length);
        while (n === i);
        return goTo(n);
      }
      if (i < q.length - 1) return goTo(i + 1);
      if (rp === 'all' || !auto) return goTo(0);
      setPlaying(false);
    },
    [audio, goTo]
  );

  const prev = useCallback(() => {
    const { queue: q, index: i } = state.current;
    if (!q.length) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    goTo(i > 0 ? i - 1 : q.length - 1);
  }, [audio, goTo]);

  const play = useCallback(
    (song, list) => {
      const q = list?.length ? list : [song];
      const i = Math.max(0, q.findIndex((s) => s._id === song._id));
      const cur = state.current.queue[state.current.index];
      if (cur && cur._id === song._id && audio.src) {
        setQueue(q);
        setIndex(i);
        audio.play();
        return;
      }
      setQueue(q);
      setIndex(i);
      loadAndPlay(q[i]);
    },
    [audio, loadAndPlay]
  );

  const toggle = useCallback(() => {
    if (!audio.src) return;
    if (audio.paused) audio.play().catch(() => { });
    else audio.pause();
  }, [audio]);

  const seek = useCallback(
    (t) => {
      audio.currentTime = t;
      setTime(t);
    },
    [audio]
  );

  const setVolume = useCallback(
    (v) => {
      audio.volume = v;
      setVolumeState(v);
      localStorage.setItem('volume', String(v));
    },
    [audio]
  );

  const enqueue = useCallback(
    (song) => {
      if (!state.current.queue.length) return play(song);
      setQueue((q) => (q.some((s) => s._id === song._id) ? q : [...q, song]));
    },
    [play]
  );

  const stop = useCallback(() => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    setQueue([]);
    setIndex(-1);
    setPlaying(false);
    setTime(0);
  }, [audio]);

  useEffect(() => {
    audio.volume = volume;
    const onTime = () => setTime(audio.currentTime);
    const onMeta = () => isFinite(audio.duration) && setDuration(audio.duration);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => next(true);
    const onErr = () => {
      setPlaying(false);
      setError('This song could not be played.');
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onErr);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onErr);
    };
  }, [audio, next]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', toggle);
    navigator.mediaSession.setActionHandler('pause', toggle);
    navigator.mediaSession.setActionHandler('previoustrack', prev);
    navigator.mediaSession.setActionHandler('nexttrack', () => next(false));
  }, [toggle, prev, next]);

  const value = useMemo(
    () => ({
      queue, index, current, playing, time, duration, volume, shuffle, repeat, error, playsVersion,
      play, toggle, next: () => next(false), prev, seek, setVolume, enqueue, stop, goTo,
      setShuffle, cycleRepeat: () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    }),
    [queue, index, current, playing, time, duration, volume, shuffle, repeat, error, playsVersion,
      play, toggle, next, prev, seek, setVolume, enqueue, stop, goTo]
  );
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
