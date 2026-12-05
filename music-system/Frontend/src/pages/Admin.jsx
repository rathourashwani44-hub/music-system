import { useCallback, useEffect, useState } from 'react';
import { Trash2, Users, Music, Disc3, ListMusic, PlayCircle, Mic2 } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Empty from '../components/Empty.jsx';

const STAT_TILES = [
  ['users', 'Listeners', Users],
  ['artists', 'Artists', Mic2],
  ['songs', 'Songs', Music],
  ['albums', 'Albums', Disc3],
  ['playlists', 'Playlists', ListMusic],
  ['plays', 'Total plays', PlayCircle],
];

export default function Admin() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');

  const loadStats = useCallback(() => api.get('/admin/stats').then((d) => setStats(d.stats)).catch((e) => toast(e.message, 'error')), [toast]);
  const loadUsers = useCallback(() => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (role) qs.set('role', role);
    api.get(`/admin/users?${qs}`).then((d) => setUsers(d.users)).catch((e) => toast(e.message, 'error'));
  }, [q, role, toast]);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => {
    const t = setTimeout(loadUsers, 250);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const patch = async (u, body, msg) => {
    try {
      const d = await api.patch(`/admin/users/${u.id}`, body);
      setUsers((list) => list.map((x) => (x.id === u.id ? d.user : x)));
      toast(msg);
      loadStats();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const remove = async (u) => {
    if (!window.confirm(`Delete ${u.username}? Their playlists are removed; their songs stay in the catalogue.`)) return;
    try {
      await api.del(`/admin/users/${u.id}`);
      setUsers((list) => list.filter((x) => x.id !== u.id));
      toast('User deleted');
      loadStats();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="stack">
      <header className="page-head">
        <h1>Admin</h1>
        <p className="muted">Accounts, roles and catalogue totals.</p>
      </header>

      <section className="stat-grid" aria-label="Totals">
        {STAT_TILES.map(([key, label, Icon]) => (
          <div key={key} className="stat glass">
            <Icon size={22} />
            <strong>{stats ? stats[key].toLocaleString() : '–'}</strong>
            <span className="muted">{label}</span>
          </div>
        ))}
      </section>

      <section className="panel glass">
        <div className="filters">
          <h2>Users</h2>
          <input className="glass-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" aria-label="Search users" />
          <label className="select-wrap">
            <span className="sr">Filter by role</span>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">All roles</option>
              <option value="user">Listeners</option>
              <option value="artist">Artists</option>
              <option value="admin">Admins</option>
            </select>
          </label>
        </div>
        {users === null ? <p className="muted pad">Loading…</p> : users.length === 0 ? <Empty title="No users match" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th className="hide-sm">Joined</th><th><span className="sr">Actions</span></th></tr></thead>
              <tbody>
                {users.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id}>
                      <td><div className="cell-song"><span className="avatar sm">{u.username[0].toUpperCase()}</span><div><strong className="truncate">{u.username}{self && ' (you)'}</strong><small className="muted truncate">{u.email}</small></div></div></td>
                      <td>
                        <label className="select-wrap compact">
                          <span className="sr">Role for {u.username}</span>
                          <select value={u.role} disabled={self} onChange={(e) => patch(u, { role: e.target.value }, `${u.username} is now ${e.target.value}`)}>
                            <option value="user">Listener</option>
                            <option value="artist">Artist</option>
                            <option value="admin">Admin</option>
                          </select>
                        </label>
                      </td>
                      <td>
                        <button className={`status ${u.isActive ? 'ok' : 'off'}`} disabled={self} onClick={() => patch(u, { isActive: !u.isActive }, u.isActive ? 'Account deactivated' : 'Account activated')}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </button>
                      </td>
                      <td className="muted hide-sm">{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td className="actions">
                        <button className="icon-btn danger" disabled={self} onClick={() => remove(u)} aria-label={`Delete ${u.username}`}><Trash2 size={17} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
