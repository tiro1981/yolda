// "Adminga xabar": foydalanuvchi va admin o'rtasidagi yozishma (real vaqtda).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, SendHorizontal } from 'lucide-react';
import { ErrorView, LoadingView, RoundNavButton, Spinner } from '../components/ui.jsx';
import { SupportConfig } from '../config.js';
import { useSupportMessages } from '../hooks/data.js';
import { markSupportRead, sendSupportMessage } from '../lib/api.js';
import { clock, dayMonth, startOfDay } from '../lib/format.js';
import { useSession } from '../state/session.jsx';
import { S } from '../strings.js';

function dayLabel(d) {
  const today = startOfDay(new Date()).getTime();
  const day = startOfDay(d).getTime();
  if (day === today) return S.today;
  if (day === today - 86_400_000) return 'Kecha';
  return dayMonth(d);
}

export default function SupportScreen() {
  const navigate = useNavigate();
  const { uid } = useSession();
  const { messages, unread, error, loading, reload } = useSupportMessages();
  const [sent, setSent] = useState([]); // realtime kelguncha yuborilganlar
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const listRef = useRef(null);

  const all = useMemo(() => {
    const map = new Map();
    for (const m of sent) map.set(m.id, m);
    for (const m of messages || []) map.set(m.id, m);
    return [...map.values()].sort((a, b) => a.createdAt - b.createdAt);
  }, [messages, sent]);

  // Yangi xabar kelganda pastga o'tkazish.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [all.length]);

  // Ekran ochiq turganda admin javoblari "o'qildi" bo'ladi.
  useEffect(() => {
    if (uid && unread > 0) markSupportRead(uid).catch((e) => console.warn("O'qildi belgilanmadi:", e));
  }, [uid, unread]);

  const send = async (ev) => {
    ev.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const msg = await sendSupportMessage(uid, body);
      setSent((list) => [...list, msg]);
      setText('');
    } catch (e) {
      console.warn('Xabar yuborilmadi:', e);
      setSendError(S.supportSendError);
    } finally {
      setSending(false);
    }
  };

  let body;
  if (loading && !all.length) body = <LoadingView onDark={false} />;
  else if (error && !all.length) body = <ErrorView message={S.supportLoadError} onRetry={reload} />;
  else if (!all.length) {
    body = (
      <div className="support-empty">
        <MessageCircle size={36} />
        <div className="section">{S.supportEmptyTitle}</div>
        <p className="caption">{S.supportEmptyBody}</p>
      </div>
    );
  } else {
    let lastDay = null;
    body = all.map((m) => {
      const day = dayLabel(m.createdAt);
      const showDay = day !== lastDay;
      lastDay = day;
      return (
        <div key={m.id} className="support-item">
          {showDay && <div className="support-day">{day}</div>}
          <div className={`bubble ${m.fromAdmin ? 'bubble--admin' : 'bubble--me'}`}>
            {m.fromAdmin && <span className="bubble__who">{S.supportAdmin}</span>}
            <p className="bubble__text">{m.body}</p>
            <span className="bubble__meta">
              {clock(m.createdAt)}
              {!m.fromAdmin && m.readAt ? ` · ${S.supportRead}` : ''}
            </span>
          </div>
        </div>
      );
    });
  }

  return (
    <main className="screen support">
      <header className="support__head">
        <RoundNavButton onClick={() => navigate(-1)} />
        <div>
          <h1 className="title">{S.supportTitle}</h1>
          <p className="caption">{S.supportSubtitle}</p>
        </div>
      </header>
      <div className="support__list scroll" ref={listRef}>
        {body}
      </div>
      <form className="support__composer" onSubmit={send}>
        {sendError && <p className="caption text-error">{sendError}</p>}
        <div className="support__row">
          <textarea
            className="support__input"
            rows={1}
            value={text}
            maxLength={SupportConfig.maxLength}
            placeholder={S.supportPlaceholder}
            disabled={sending}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) send(e);
            }}
          />
          <button
            type="submit"
            className="support__send"
            disabled={sending || !text.trim()}
            aria-label={S.supportSend}
            title={S.supportSend}
          >
            {sending ? <Spinner /> : <SendHorizontal size={22} />}
          </button>
        </div>
      </form>
    </main>
  );
}
