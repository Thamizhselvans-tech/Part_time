import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, getAccessToken, SOCKET_URL } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, LoadingSkeleton } from '../components/States';

export const MessagesPage: React.FC = () => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Array<{ id: string; lastMessage?: { content: string } }>>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Array<{ id: string; senderId: string; content: string }>>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/conversations')
      .then((res) => setConversations(res.data?.data?.items || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!activeId) return;
    api.get(`/conversations/${activeId}/messages`).then((res) => {
      setMessages((res.data?.data?.items || []).slice().reverse());
    });

    const token = getAccessToken();
    if (!token) return;
    const socket = io(SOCKET_URL, { auth: { token } });
    socket.emit('conversation:join', activeId);
    socket.on('message:new', (msg: { id: string; conversationId: string; senderId: string; content: string }) => {
      if (msg.conversationId === activeId) {
        setMessages((prev) => [...prev, msg]);
      }
    });
    return () => {
      socket.disconnect();
    };
  }, [activeId]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    await api.post(`/conversations/${activeId}/messages`, { content: draft.trim() });
    setDraft('');
    const res = await api.get(`/conversations/${activeId}/messages`);
    setMessages((res.data?.data?.items || []).slice().reverse());
  };

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-10"><LoadingSkeleton count={2} /></div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold mb-6">Messages</h1>
      {conversations.length === 0 ? (
        <EmptyState title="No conversations yet" description="Conversations unlock after a job application exists between worker and employer." />
      ) : (
        <div className="grid md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
            {conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveId(c.id)}
                className={`w-full text-left rounded-xl p-3 text-sm ${activeId === c.id ? 'bg-brand-500/10 text-brand-600' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                <p className="font-semibold truncate">Chat #{c.id.slice(0, 8)}</p>
                <p className="text-xs text-slate-500 truncate">{c.lastMessage?.content || 'No messages yet'}</p>
              </button>
            ))}
          </div>
          <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col h-96">
            <div className="flex-1 overflow-y-auto space-y-2 mb-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-xs rounded-xl px-3 py-2 text-sm ${m.senderId === user?.id ? 'ml-auto bg-brand-500 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                >
                  {m.content}
                </div>
              ))}
            </div>
            {activeId && (
              <form onSubmit={send} className="flex gap-2">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                />
                <button type="submit" className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white">
                  Send
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<Array<{ id: string; title: string; message: string; isRead: boolean }>>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api.get('/notifications').then((res) => setItems(res.data?.data?.items || [])).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const markAll = async () => {
    await api.post('/notifications/read-all');
    load();
  };

  if (loading) return <div className="mx-auto max-w-4xl px-4 py-10"><LoadingSkeleton count={3} /></div>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {items.length > 0 && (
          <button onClick={markAll} className="text-sm font-semibold text-brand-500">Mark all read</button>
        )}
      </div>
      {items.length === 0 ? (
        <EmptyState title="No notifications" description="You are all caught up." />
      ) : (
        items.map((n) => (
          <div key={n.id} className={`rounded-2xl border p-4 ${n.isRead ? 'border-slate-200 dark:border-slate-800' : 'border-brand-500 bg-brand-500/5'}`}>
            <p className="font-semibold text-sm">{n.title}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{n.message}</p>
          </div>
        ))
      )}
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [area, setArea] = useState(user?.location?.area || user?.location?.locality || '');
  const [msg, setMsg] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.patch('/profiles/me', {
      name,
      location: {
        ...user?.location,
        area,
        locality: area,
      },
    });
    await refreshUser();
    setMsg('Profile updated.');
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold mb-6">My Profile</h1>
      <form onSubmit={save} className="rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        {msg && <p className="text-sm text-emerald-600">{msg}</p>}
        <div>
          <label className="block text-sm font-medium mb-1">Full Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Area / Locality (Manual)</label>
          <input value={area} onChange={(e) => setArea(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <button type="submit" className="rounded-xl bg-brand-500 px-5 py-2 text-sm font-semibold text-white">Save Changes</button>
      </form>
    </div>
  );
};

export const StaticInfoPage: React.FC<{ title: string; body: string }> = ({ title, body }) => (
  <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
    <h1 className="text-3xl font-bold text-navy-900 dark:text-white">{title}</h1>
    <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">{body}</p>
  </div>
);
