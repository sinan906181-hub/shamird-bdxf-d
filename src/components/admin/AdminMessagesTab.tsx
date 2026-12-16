import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MailOpen,
  Reply,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { ContactMessage } from '../../types/portfolio';

export function AdminMessagesTab({
  messages,
  smtpConfigured = false,
  onChange,
  onStatsRefresh,
  authFetch,
}: {
  messages: ContactMessage[];
  smtpConfigured?: boolean;
  onChange: (items: ContactMessage[]) => void;
  onStatsRefresh: () => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Reply composer state
  const [replyOpen, setReplyOpen] = useState(false);
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replySuccess, setReplySuccess] = useState<string | null>(null);

  const selected = useMemo(
    () => messages.find((m) => m.id === selectedId) || null,
    [messages, selectedId],
  );

  useEffect(() => {
    if (!selected) {
      setReplyOpen(false);
      setReplyError(null);
      setReplySuccess(null);
      return;
    }
    const baseSubj = selected.subject.trim();
    setReplySubject(/^re:/i.test(baseSubj) ? baseSubj : `Re: ${baseSubj}`);
    setReplyBody(`Hi ${selected.name.split(/\s+/)[0] || selected.name},\n\nThank you for reaching out!\n\n`);
    setReplyError(null);
    setReplySuccess(null);
  }, [selected?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (filter === 'unread' && m.isRead) return false;
      if (filter === 'read' && !m.isRead) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q)
      );
    });
  }, [messages, search, filter]);

  const toggleRead = async (msg: ContactMessage, nextRead: boolean) => {
    const res = await authFetch(`/api/admin/messages/${msg.id}/read`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isRead: nextRead }),
    });
    if (res.ok) {
      const data = await res.json();
      onChange(data.messages);
      onStatsRefresh();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await authFetch(`/api/admin/messages/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onChange(data.messages);
      onStatsRefresh();
      if (selectedId === id) setSelectedId(null);
    }
  };

  const handleCopyEmail = async (msg: ContactMessage) => {
    try {
      await navigator.clipboard.writeText(msg.email);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleSendDirectReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setReplyError(null);
    setReplySuccess(null);
    setSendingReply(true);

    try {
      const res = await authFetch(`/api/admin/messages/${selected.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: replySubject,
          body: replyBody,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setReplyError(payload.error || 'Could not send email reply.');
      } else {
        onChange(payload.messages);
        onStatsRefresh();
        setReplySuccess(`Reply sent to ${selected.email}`);
        setReplyBody('');
        setReplyOpen(false);
      }
    } catch {
      setReplyError('Network error while sending reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleLogExternalReply = async (deliveryMethod: 'gmail' | 'mailto') => {
    if (!selected) return;
    const subj = replySubject.trim() || `Re: ${selected.subject}`;
    const body = replyBody.trim() || '(Sent via external mail client)';
    try {
      const res = await authFetch(`/api/admin/messages/${selected.id}/reply-log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: subj, body, deliveryMethod }),
      });
      if (res.ok) {
        const payload = await res.json();
        onChange(payload.messages);
        onStatsRefresh();
      }
    } catch {
      // Ignore non-critical log failure
    }
  };

  const gmailComposeUrl = selected
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(selected.email)}&su=${encodeURIComponent(replySubject)}&body=${encodeURIComponent(replyBody)}`
    : '#';

  const mailtoComposeUrl = selected
    ? `mailto:${selected.email}?subject=${encodeURIComponent(replySubject)}&body=${encodeURIComponent(replyBody)}`
    : '#';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Contact Messages</h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">
            Search, inspect, and reply directly via email to client inquiries.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 px-3 py-1.5 text-[11px] font-mono-tabular border border-[#1E1E1E] bg-[#0B0B0B] rounded-lg text-[#8A8A8A]">
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${smtpConfigured ? 'bg-[#00F6AC]' : 'bg-[#8A8A8A]'}`}
          />
          <span>{smtpConfigured ? 'SMTP Email Active' : 'Gmail / Mail App Reply Ready'}</span>
        </span>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8A8A8A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or subject..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white placeholder:text-white/35 focus:outline-none focus:border-[#00F6AC]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg w-fit">
          {(['all', 'unread', 'read'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                filter === f ? 'bg-[#00F6AC] text-[#020202]' : 'text-[#8A8A8A] hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl text-sm text-[#8A8A8A]">
          No messages match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-2.5">
            {filtered.map((msg) => {
              const replyCount = msg.replies?.length || 0;
              return (
                <div
                  key={msg.id}
                  onClick={() => {
                    setSelectedId(msg.id);
                    if (!msg.isRead) toggleRead(msg, true);
                  }}
                  className={`p-4 border rounded-xl cursor-pointer transition-colors ${
                    selectedId === msg.id
                      ? 'border-[#00F6AC] bg-[#141414]'
                      : 'border-[#1E1E1E] bg-[#0B0B0B] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">{msg.name}</span>
                        {!msg.isRead && <span className="text-[11px] font-medium text-[#00F6AC]">· Unread</span>}
                        {replyCount > 0 && (
                          <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded border border-[#00F6AC]/40 text-[#00F6AC]">
                            Replied
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#8A8A8A] truncate">{msg.email}</p>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-[#8A8A8A] shrink-0">
                      {new Date(msg.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-white/90 mt-2 truncate">{msg.subject}</p>
                  <p className="text-xs text-[#8A8A8A] mt-0.5 line-clamp-2">{msg.message}</p>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {selected ? (
              <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-5 sticky top-6">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1E1E1E]">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-white">{selected.subject}</h3>
                    <p className="text-xs text-[#8A8A8A] mt-1">
                      From <span className="text-white">{selected.name}</span> ({selected.email})
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#8A8A8A] mt-1">
                      {new Date(selected.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-white/90 whitespace-pre-line">{selected.message}</p>

                {replySuccess && (
                  <div className="p-3 border border-[#00F6AC]/45 bg-[#00F6AC]/10 rounded-lg text-xs text-[#00F6AC] flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{replySuccess}</span>
                  </div>
                )}

                {/* Sent Reply History */}
                {selected.replies && selected.replies.length > 0 && (
                  <div className="space-y-2.5 pt-3 border-t border-[#1E1E1E]">
                    <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#00F6AC]">
                      Sent Replies ({selected.replies.length})
                    </p>
                    <div className="space-y-2">
                      {selected.replies.map((rep) => (
                        <div
                          key={rep.id}
                          className="p-3.5 border border-[#1E1E1E] bg-[#020202] rounded-lg space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#8A8A8A]">
                            <span className="text-white/90 font-medium truncate">
                              To: {rep.toEmail} · {rep.subject}
                            </span>
                            <span className="font-mono-tabular shrink-0">
                              {rep.deliveryMethod.toUpperCase()} · {new Date(rep.sentAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs text-[#8A8A8A] whitespace-pre-line">{rep.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Bar */}
                <div className="pt-4 border-t border-[#1E1E1E] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReplyOpen((prev) => !prev);
                      setReplyError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg hover:opacity-90 cursor-pointer"
                  >
                    <Reply className="w-3.5 h-3.5" />
                    <span>{replyOpen ? 'Close Reply' : 'Reply via Email'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyEmail(selected)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white hover:border-[#00F6AC] cursor-pointer"
                  >
                    {copiedId === selected.id ? (
                      <Check className="w-3.5 h-3.5 text-[#00F6AC]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === selected.id ? 'Copied' : 'Copy Email'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleRead(selected, !selected.isRead)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white hover:border-[#00F6AC] cursor-pointer"
                  >
                    {selected.isRead ? <Mail className="w-3.5 h-3.5" /> : <MailOpen className="w-3.5 h-3.5" />}
                    <span>{selected.isRead ? 'Mark Unread' : 'Mark Read'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#1E1E1E] rounded-lg text-[#8A8A8A] hover:text-[#FFFFFF] hover:border-[#FFFFFF]/40 cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                {/* Inline Email Reply Composer */}
                {replyOpen && (
                  <form
                    onSubmit={handleSendDirectReply}
                    className="p-4 border border-[#00F6AC]/45 bg-[#020202] rounded-xl space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-white">
                        Reply to <span className="text-[#00F6AC]">{selected.email}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setReplyOpen(false)}
                        aria-label="Close reply composer"
                        className="p-1 text-[#8A8A8A] hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div>
                      <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#8A8A8A] mb-1">
                        Subject
                      </label>
                      <input
                        type="text"
                        required
                        value={replySubject}
                        onChange={(e) => setReplySubject(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white focus:outline-none focus:border-[#00F6AC]"
                      />
                    </div>

                    <div>
                      <label className="block font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#8A8A8A] mb-1">
                        Message
                      </label>
                      <textarea
                        rows={5}
                        required
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder={`Write your reply to ${selected.name}...`}
                        className="w-full px-3 py-2 text-xs bg-[#0B0B0B] border border-[#1E1E1E] rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:border-[#00F6AC] resize-y"
                      />
                    </div>

                    {replyError && (
                      <p className="p-2.5 border border-[#1E1E1E] bg-[#141414] rounded-lg text-xs text-white/90">
                        {replyError}
                      </p>
                    )}

                    {!smtpConfigured && (
                      <p className="text-[11px] text-[#8A8A8A] leading-relaxed">
                        Server SMTP is not configured yet—use <span className="text-white">Send via Gmail</span> or{' '}
                        <span className="text-white">Mail App</span> below with your message pre-filled, or add{' '}
                        <span className="font-mono-tabular text-[#00F6AC]">SMTP_HOST / SMTP_USER / SMTP_PASS</span> in
                        Settings &rarr; Secrets for 1-click direct delivery.
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {smtpConfigured && (
                        <button
                          type="submit"
                          disabled={sendingReply}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#00F6AC] text-[#020202] rounded-lg hover:opacity-90 disabled:opacity-60 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{sendingReply ? 'Sending...' : 'Send Email Reply'}</span>
                        </button>
                      )}

                      <a
                        href={gmailComposeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleLogExternalReply('gmail')}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                          smtpConfigured
                            ? 'border border-[#1E1E1E] text-white hover:border-[#00F6AC]'
                            : 'bg-[#00F6AC] text-[#020202] hover:opacity-90'
                        }`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Send via Gmail</span>
                      </a>

                      <a
                        href={mailtoComposeUrl}
                        onClick={() => handleLogExternalReply('mailto')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#1E1E1E] rounded-lg text-white hover:border-[#00F6AC]"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Open Mail App</span>
                      </a>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="p-10 text-center border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl text-xs text-[#8A8A8A]">
                Select a message to inspect details, reply via email, or copy the sender email.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
