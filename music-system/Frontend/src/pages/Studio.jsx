import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, Pencil, Trash2, Music4 } from 'lucide-react';
import { api, fmtTime } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Cover from '../components/Cover.jsx';
import Modal from '../components/Modal.jsx';
import Empty from '../components/Empty.jsx';

function UploadForm({ albums, onDone }) {
  const { user } = useAuth();
  const toast = useToast();
  const [audio, setAudio] = useState(null);
  const [cover, setCover] = useState(null);
  const [fields, setFields] = useState({ title: '', artist: user.username, genre: '', albumTitle: '' });
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const audioInput = useRef(null);
  const coverInput = useRef(null);
  const set = (k) => (e) => setFields((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!audio) return setError('Choose an audio file first');
    if (audio.size > 80 * 1024 * 1024) return setError('Audio file is larger than 80 MB');
    if (cover && cover.size > 10 * 1024 * 1024) return setError('Cover image is larger than 10 MB');
    const fd = new FormData();
    Object.entries(fields).forEach(([k, v]) => v.trim() && fd.append(k, v.trim()));
    fd.append('audio', audio);
    if (cover) fd.append('cover', cover);
    setProgress(0);
    try {
      const d = await api.upload('/songs', fd, setProgress);
      toast(`“${d.song.title}” uploaded`);
      setAudio(null); setCover(null);
      setFields((f) => ({ ...f, title: '', genre: '' }));
      if (audioInput.current) audioInput.current.value = '';
      if (coverInput.current) coverInput.current.value = '';
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
    }
  };

  return (
    <form className="panel glass studio-form" onSubmit={submit}>
      <h2><Upload size={20} /> Upload a song</h2>
      <div className="form-grid">
        <label className="lbl wide">Audio file (mp3, m4a, wav, flac, ogg)
          <input ref={audioInput} type="file" accept=".mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,audio/*" onChange={(e) => {
            const f = e.target.files[0];
            setAudio(f || null);
            if (f && !fields.title) setFields((x) => ({ ...x, title: f.name.replace(/\.[^.]+$/, '') }));
          }} />
        </label>
        <label className="lbl">Title<input className="glass-input" value={fields.title} onChange={set('title')} maxLength={160} placeholder="Taken from the file name if empty" /></label>
        <label className="lbl">Artist<input className="glass-input" value={fields.artist} onChange={set('artist')} maxLength={120} /></label>
        <label className="lbl">Genre<input className="glass-input" value={fields.genre} onChange={set('genre')} maxLength={40} placeholder="Pop, Lo-fi, Folk…" /></label>
        <label className="lbl">Album
          <input className="glass-input" list="album-options" value={fields.albumTitle} onChange={set('albumTitle')} maxLength={120} placeholder="Pick one or type a new name" />
          <datalist id="album-options">{albums.map((a) => <option key={a._id} value={a.title} />)}</datalist>
        </label>
        <label className="lbl wide">Cover image (optional, jpg, png or webp)
          <input ref={coverInput} type="file" accept=".jpg,.jpeg,.png,.webp,image/*" onChange={(e) => setCover(e.target.files[0] || null)} />
        </label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {progress !== null && <div className="progress" role="progressbar" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${progress}%` }} /><em>{progress}%</em></div>}
      <button className="btn-white" disabled={progress !== null || !audio}>{progress !== null ? 'Uploading…' : 'Upload song'}</button>
    </form>
  );
}

function EditModal({ song, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ title: song.title, artist: song.artist, genre: song.genre || '', albumTitle: song.album?.title || '' });
  const [cover, setCover] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fd = new FormData();
    fd.append('title', f.title);
    fd.append('artist', f.artist);
    fd.append('genre', f.genre);
    // keep the existing album record when the name is unchanged, otherwise find-or-create by name
    const same = song.album && f.albumTitle.trim() === song.album.title;
    fd.append('albumId', same ? song.album._id : '');
    fd.append('albumTitle', same ? '' : f.albumTitle.trim());
    if (cover) fd.append('cover', cover);
    try {
      await api.putForm(`/songs/${song._id}`, fd);
      toast('Song updated');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Edit song" onClose={onClose}>
      <form onSubmit={save} className="form-grid one">
        <label className="lbl">Title<input className="glass-input" value={f.title} onChange={set('title')} required maxLength={160} /></label>
        <label className="lbl">Artist<input className="glass-input" value={f.artist} onChange={set('artist')} required maxLength={120} /></label>
        <label className="lbl">Genre<input className="glass-input" value={f.genre} onChange={set('genre')} maxLength={40} /></label>
        <label className="lbl">Album (leave empty for none)<input className="glass-input" value={f.albumTitle} onChange={set('albumTitle')} maxLength={120} /></label>
        <label className="lbl">Replace cover<input type="file" accept=".jpg,.jpeg,.png,.webp,image/*" onChange={(e) => setCover(e.target.files[0] || null)} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-white" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Studio() {
  const { user, hasRole } = useAuth();
  const isAdmin = hasRole('admin');
  const toast = useToast();
  const [songs, setSongs] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [q, setQ] = useState('');
  const [albums, setAlbums] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = useCallback(
    async (p = 1, query = q) => {
      const qs = new URLSearchParams({ page: p, limit: 20, sort: 'new' });
      if (!isAdmin) qs.set('mine', 'true');
      if (query) qs.set('q', query);
      try {
        const d = await api.get(`/songs?${qs}`);
        setSongs((prev) => (p === 1 || !prev ? d.songs : [...prev, ...d.songs]));
        setTotal(d.total); setPage(d.page); setPages(d.pages);
      } catch (e) {
        toast(e.message, 'error');
      }
    },
    [isAdmin, q, toast]
  );

  const loadAlbums = useCallback(() => {
    api.get(`/albums?limit=60${isAdmin ? '' : '&mine=true'}`).then((d) => setAlbums(d.albums)).catch(() => {});
  }, [isAdmin]);

  useEffect(() => { loadAlbums(); }, [loadAlbums]);
  useEffect(() => {
    const t = setTimeout(() => load(1, q), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, isAdmin]);

  const refresh = () => { load(1, q); loadAlbums(); };

  const remove = async (s) => {
    if (!window.confirm(`Delete “${s.title}”? This also removes the audio file.`)) return;
    try {
      await api.del(`/songs/${s._id}`);
      toast('Song deleted');
      refresh();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="stack">
      <header className="page-head">
        <h1>Studio</h1>
        <p className="muted">{isAdmin ? 'Manage every song in the catalogue.' : 'Upload and manage your own songs.'}</p>
      </header>
      <UploadForm albums={albums} onDone={refresh} />

      <section className="panel glass">
        <div className="filters">
          <h2><Music4 size={20} /> {isAdmin ? 'All songs' : 'Your songs'} <span className="muted count">{total}</span></h2>
          <input className="glass-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by title, artist or genre" aria-label="Filter songs" />
        </div>
        {songs === null ? <p className="muted pad">Loading…</p> : songs.length === 0 ? (
          <Empty title={q ? 'No songs match' : 'You have not uploaded anything yet'}>{!q && 'Use the form above to add your first song.'}</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Song</th><th className="hide-sm">Album</th>{isAdmin && <th className="hide-md">Uploaded by</th>}<th className="hide-sm">Length</th><th className="hide-sm">Plays</th><th className="hide-sm">Likes</th><th><span className="sr">Actions</span></th></tr></thead>
              <tbody>
                {songs.map((s) => (
                  <tr key={s._id}>
                    <td><div className="cell-song"><Cover src={s.coverUrl} seed={s.title} className="mini-cover" alt="" /><div><strong className="truncate">{s.title}</strong><small className="muted truncate">{s.artist}</small></div></div></td>
                    <td className="muted hide-sm">{s.album?.title || '—'}</td>
                    {isAdmin && <td className="muted hide-md">{s.uploadedBy ? (String(s.uploadedBy) === user.id ? 'You' : 'Another user') : 'Removed user'}</td>}
                    <td className="muted hide-sm">{fmtTime(s.duration)}</td>
                    <td className="hide-sm">{s.plays}</td>
                    <td className="hide-sm">{s.likes}</td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => setEditing(s)} aria-label={`Edit ${s.title}`}><Pencil size={17} /></button>
                      <button className="icon-btn danger" onClick={() => remove(s)} aria-label={`Delete ${s.title}`}><Trash2 size={17} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {page < pages && <button className="btn-outline center" onClick={() => load(page + 1)}>Load more</button>}
      </section>
      {editing && <EditModal song={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
    </div>
  );
}
