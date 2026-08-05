import React, { useState, useRef, useEffect } from 'react';
import { useSocket } from '@/context/SocketContext';
import { Send, X, Settings, HelpCircle, Trash2, MessageSquare, ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { COLOR_NAMES, resolveColor } from '@/lib/chatColors';
import hljs from 'highlight.js';
import 'highlight.js/styles/atom-one-dark.css';

// ── Emoji Data ──────────────────────────────────────────────────────────────
const EMOJI_LIST = [
  { name: 'smile', emoji: '😊' },
  { name: 'grin', emoji: '😁' },
  { name: 'joy', emoji: '😂' },
  { name: 'rofl', emoji: '🤣' },
  { name: 'wink', emoji: '😉' },
  { name: 'cool', emoji: '😎' },
  { name: 'thinking', emoji: '🤔' },
  { name: 'raised_eyebrow', emoji: '🤨' },
  { name: 'innocent', emoji: '😇' },
  { name: 'love', emoji: '🥰' },
  { name: 'heart_eyes', emoji: '😍' },
  { name: 'kiss', emoji: '😘' },
  { name: 'yum', emoji: '😋' },
  { name: 'tongue', emoji: '😛' },
  { name: 'zany', emoji: '🤪' },
  { name: 'monocle', emoji: '🧐' },
  { name: 'nerd', emoji: '🤓' },
  { name: 'money_mouth', emoji: '🤑' },
  { name: 'sweat_smile', emoji: '😅' },
  { name: 'upside_down', emoji: '🙃' },
  { name: 'pensive', emoji: '😔' },
  { name: 'relieved', emoji: '😌' },
  { name: 'smirk', emoji: '😏' },
  { name: 'unamused', emoji: '😒' },
  { name: 'expressionless', emoji: '😑' },
  { name: 'zipper', emoji: '🤐' },
  { name: 'shush', emoji: '🤫' },
  { name: 'lying', emoji: '🤥' },
  { name: 'sad', emoji: '😢' },
  { name: 'cry', emoji: '😭' },
  { name: 'pleading', emoji: '🥺' },
  { name: 'surprised', emoji: '😮' },
  { name: 'wow', emoji: '😲' },
  { name: 'scream', emoji: '😱' },
  { name: 'flushed', emoji: '😳' },
  { name: 'nervous', emoji: '😬' },
  { name: 'exploding', emoji: '🤯' },
  { name: 'angry', emoji: '😠' },
  { name: 'rage', emoji: '😡' },
  { name: 'skull', emoji: '💀' },
  { name: 'ghost', emoji: '👻' },
  { name: 'robot', emoji: '🤖' },
  { name: 'alien', emoji: '👽' },
  { name: 'poop', emoji: '💩' },
  { name: 'thumbsup', emoji: '👍' },
  { name: 'thumbsdown', emoji: '👎' },
  { name: 'clap', emoji: '👏' },
  { name: 'wave', emoji: '👋' },
  { name: 'pray', emoji: '🙏' },
  { name: 'raised_hands', emoji: '🙌' },
  { name: 'muscle', emoji: '💪' },
  { name: 'ok', emoji: '👌' },
  { name: 'call', emoji: '🤙' },
  { name: 'facepalm', emoji: '🤦' },
  { name: 'shrug', emoji: '🤷' },
  { name: 'point_up', emoji: '☝️' },
  { name: 'eyes', emoji: '👀' },
  { name: 'brain', emoji: '🧠' },
  { name: 'heart', emoji: '❤️' },
  { name: 'broken_heart', emoji: '💔' },
  { name: 'fire', emoji: '🔥' },
  { name: 'star', emoji: '⭐' },
  { name: 'sparkles', emoji: '✨' },
  { name: 'speech', emoji: '💬' },
  { name: 'zzz', emoji: '💤' },
  { name: 'check', emoji: '✅' },
  { name: 'x', emoji: '❌' },
  { name: 'no', emoji: '🚫' },
  { name: 'warning', emoji: '⚠️' },
  { name: 'question', emoji: '❓' },
  { name: 'exclamation', emoji: '❗' },
  { name: 'lightning', emoji: '⚡' },
  { name: 'snowflake', emoji: '❄️' },
  { name: 'trophy', emoji: '🏆' },
  { name: 'crown', emoji: '👑' },
  { name: 'diamond', emoji: '💎' },
  { name: 'money_bag', emoji: '💰' },
  { name: 'cards', emoji: '🃏' },
  { name: 'dice', emoji: '🎲' },
  { name: 'slot', emoji: '🎰' },
  { name: 'luck', emoji: '🍀' },
  { name: 'spades', emoji: '♠️' },
  { name: 'hearts_suit', emoji: '♥️' },
  { name: 'diamonds_suit', emoji: '♦️' },
  { name: 'clubs', emoji: '♣️' },
  { name: 'party', emoji: '🎉' },
  { name: 'tada', emoji: '🎊' },
  { name: 'rocket', emoji: '🚀' },
  { name: 'bomb', emoji: '💣' },
  { name: 'pizza', emoji: '🍕' },
  { name: 'beer', emoji: '🍺' },
  { name: 'coffee', emoji: '☕' },
  { name: 'cactus', emoji: '🌵' },
  { name: 'sunglasses', emoji: '🕶️' },
];

// ── Markdown Renderer ───────────────────────────────────────────────────────
let _k = 0;
const mk = () => String(_k++);

function parseInline(text: string, myName?: string, knownNames?: string[], isOwnMessage?: boolean): React.ReactNode[] {
  const result: React.ReactNode[] = [];
  let i = 0;
  let buf = '';

  const flush = () => { if (buf) { result.push(buf); buf = ''; } };

  while (i < text.length) {
    // Inline code: `...`
    if (text[i] === '`' && text[i + 1] !== '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i) {
        flush();
        result.push(
          <code key={mk()} style={{
            fontFamily: 'monospace', fontSize: '0.85em',
            background: 'var(--ui-surface-md)', borderRadius: 3,
            padding: '1px 4px', color: 'var(--ui-text)',
          }}>{text.slice(i + 1, end)}</code>
        );
        i = end + 1;
        continue;
      }
    }
    // Bold: **...**
    if (text.slice(i, i + 2) === '**') {
      const end = text.indexOf('**', i + 2);
      if (end >= i + 2) {
        flush();
        result.push(<strong key={mk()}>{parseInline(text.slice(i + 2, end), myName, knownNames, isOwnMessage)}</strong>);
        i = end + 2;
        continue;
      }
    }
    // Italic: *...* (not **)
    if (text[i] === '*' && text[i + 1] !== '*') {
      const end = text.indexOf('*', i + 1);
      if (end > i && text[end + 1] !== '*') {
        flush();
        result.push(<em key={mk()}>{parseInline(text.slice(i + 1, end), myName, knownNames, isOwnMessage)}</em>);
        i = end + 1;
        continue;
      }
    }
    // Underline: __...__
    if (text.slice(i, i + 2) === '__') {
      const end = text.indexOf('__', i + 2);
      if (end >= i + 2) {
        flush();
        result.push(
          <span key={mk()} style={{ textDecoration: 'underline' }}>
            {parseInline(text.slice(i + 2, end), myName, knownNames, isOwnMessage)}
          </span>
        );
        i = end + 2;
        continue;
      }
    }
    // Strikethrough: ~~...~~
    if (text.slice(i, i + 2) === '~~') {
      const end = text.indexOf('~~', i + 2);
      if (end >= i + 2) {
        flush();
        result.push(
          <span key={mk()} style={{ textDecoration: 'line-through', opacity: 0.7 }}>
            {parseInline(text.slice(i + 2, end), myName, knownNames, isOwnMessage)}
          </span>
        );
        i = end + 2;
        continue;
      }
    }
    // Colored text: $text$HEXCODE or $text$colorname  (case-insensitive)
    if (text[i] === '$' && i + 1 < text.length) {
      const rest = text.slice(i + 1);
      const colorMatch = rest.match(/^(.+?)\$([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[a-zA-Z][a-zA-Z0-9]*)(?=\s|$|[^a-zA-Z0-9])/);
      if (colorMatch) {
        const hex = resolveColor(colorMatch[2]);
        if (hex) {
          flush();
          result.push(
            <span key={mk()} style={{ color: `#${hex}` }}>
              {parseInline(colorMatch[1], myName, knownNames, isOwnMessage)}
            </span>
          );
          i += 1 + colorMatch[1].length + 1 + colorMatch[2].length;
          continue;
        }
      }
    }
    // Mention: @Name (supports names with spaces by matching known player names first)
    if (text[i] === '@' && i + 1 < text.length) {
      const rest = text.slice(i + 1);
      // Try to match a known name (longest first) so "Rob Snow" beats "Rob"
      let name: string | null = null;
      if (knownNames && knownNames.length > 0) {
        const sorted = [...knownNames].sort((a, b) => b.length - a.length);
        for (const n of sorted) {
          if (rest.toLowerCase().startsWith(n.toLowerCase())) {
            // Ensure the character after the name is a word boundary (space, punctuation, or end)
            const afterIdx = n.length;
            const charAfter = rest[afterIdx];
            if (charAfter === undefined || /[\s.,!?;:"')\]]/.test(charAfter)) {
              name = rest.slice(0, n.length);
              break;
            }
          }
        }
      }
      // No fallback — only highlight @mentions that match a real player in the room.
      // Unknown @words render as plain text.
      if (name) {
        const isMe = myName && name.toLowerCase() === myName.toLowerCase();
        flush();
        // Inside the sender's own blue bubble, mentions must use dark contrasting
        // colours so they don't vanish against the cyan/blue gradient background.
        const mentionStyle: React.CSSProperties = isOwnMessage
          ? isMe
            ? { color: '#7a4f00', background: 'rgba(255,215,0,0.55)', border: '1px solid rgba(180,120,0,0.7)' }
            : { color: 'rgba(0,0,40,0.88)', background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.65)' }
          : isMe
            ? { color: '#ffd700', background: 'var(--ui-surface-md)', border: '1px solid rgba(255,215,0,0.55)' }
            : { color: 'var(--ui-accent-text)', background: 'var(--ui-surface-md)', border: '1px solid var(--ui-border)' };
        result.push(
          <span key={mk()} style={{
            ...mentionStyle,
            fontWeight: 'bold',
            borderRadius: 4,
            padding: '0 3px',
            display: 'inline-block',
            lineHeight: 1.3,
          }}>@{name}</span>
        );
        i += 1 + name.length;
        continue;
      }
    }
    buf += text[i];
    i++;
  }
  flush();
  return result;
}

function parseMarkdown(text: string, myName?: string, knownNames?: string[], isOwnMessage?: boolean): React.ReactNode {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trimStart();

    // Multiline code block: ```lang
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      const codeText = codeLines.join('\n');
      let highlightedHtml: string | null = null;
      if (lang) {
        try {
          const result = hljs.getLanguage(lang)
            ? hljs.highlight(codeText, { language: lang })
            : hljs.highlightAuto(codeText);
          highlightedHtml = result.value;
        } catch {
          highlightedHtml = null;
        }
      }
      blocks.push(
        <pre key={mk()} style={{
          background: 'var(--ui-surface-md)', border: '1px solid var(--ui-border-dim)',
          borderRadius: 6, padding: '8px 10px', overflowX: 'auto',
          fontSize: '0.8em', fontFamily: 'monospace', margin: '2px 0',
          whiteSpace: 'pre', wordBreak: 'normal', overflowY: 'visible',
        }}>
          {lang && (
            <div style={{ color: '#60a5fa', fontSize: '0.75em', marginBottom: 4, fontFamily: 'sans-serif', fontWeight: 'bold' }}>
              {lang}
            </div>
          )}
          {highlightedHtml != null
            ? <code className="hljs" dangerouslySetInnerHTML={{ __html: highlightedHtml }} style={{ background: 'transparent', padding: 0, fontSize: 'inherit', fontFamily: 'inherit' }} />
            : <code style={{ color: '#e2e8f0' }}>{codeText}</code>
          }
        </pre>
      );
      i++; // skip closing ```
      continue;
    }

    // Bullet: - item (with indentation via leading spaces)
    const bulletMatch = line.match(/^(\s*)[-] (.*)/);
    if (bulletMatch) {
      const indent = Math.floor(bulletMatch[1].length / 2);
      blocks.push(
        <div key={mk()} style={{ display: 'flex', gap: 4, paddingLeft: (indent + 1) * 14 }}>
          <span style={{ color: 'rgba(0,0,0,0.4)', flexShrink: 0, marginTop: 1 }}>•</span>
          <span>{parseInline(bulletMatch[2], myName, knownNames, isOwnMessage)}</span>
        </div>
      );
      i++;
      continue;
    }

    // Blockquote: > text
    if (trimmed.startsWith('> ')) {
      blocks.push(
        <div key={mk()} style={{
          borderLeft: '3px solid rgba(0,0,0,0.25)', paddingLeft: 8,
          color: 'rgba(0,0,0,0.55)', fontStyle: 'italic', margin: '1px 0',
        }}>
          {parseInline(trimmed.slice(2), myName, knownNames, isOwnMessage)}
        </div>
      );
      i++;
      continue;
    }

    // Empty line = spacer
    if (line.trim() === '') {
      blocks.push(<div key={mk()} style={{ height: 4 }} />);
      i++;
      continue;
    }

    // Regular paragraph
    blocks.push(<div key={mk()} style={{ wordBreak: 'break-word' }}>{parseInline(line, myName, knownNames, isOwnMessage)}</div>);
    i++;
  }

  return <>{blocks}</>;
}

function hasMarkdownSyntax(text: string): boolean {
  return /(\*\*|\*[^*]|__[^_]|~~[^~]|`|^- |^> |\$[^\$]+\$[a-zA-Z]+)/m.test(text);
}

// ── ChatPanel ───────────────────────────────────────────────────────────────
interface ChatPanelProps {
  onClose: () => void;
  onLeave: () => void;
}

export function ChatPanel({ onClose, onLeave }: ChatPanelProps) {
  const { socket, roomState, myPlayerId, playerName, clearMention, privateMessages, pmUnread, hasPmNotif, clearPmUnread } = useSocket();

  const [message, setMessage] = useState('');
  const [showGameLogs, setShowGameLogs] = useState(() => {
    try { return localStorage.getItem('chat-show-game-logs') !== 'false'; } catch { return true; }
  });
  const [clearedCount, setClearedCount] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // @ mention popup
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionIdx, setMentionIdx] = useState(0);

  // : emoji popup
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiQuery, setEmojiQuery] = useState('');
  const [emojiIdx, setEmojiIdx] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const mentionListRef = useRef<HTMLDivElement>(null);
  const emojiListRef = useRef<HTMLDivElement>(null);

  // Rate limit: 1 message per 300 ms
  const lastSentAt = useRef(0);
  const [chatThrottled, setChatThrottled] = useState(false);

  // ── Private Messaging State ───────────────────────────────────────────────
  const [pmOpen, setPmOpen] = useState(false);
  const [pmSelectedPlayer, setPmSelectedPlayer] = useState<{ id: string; name: string } | null>(null);
  const [pmMsg, setPmMsg] = useState('');
  const [pmMentionOpen, setPmMentionOpen] = useState(false);
  const [pmMentionQuery, setPmMentionQuery] = useState('');
  const [pmMentionIdx, setPmMentionIdx] = useState(0);
  const [pmEmojiOpen, setPmEmojiOpen] = useState(false);
  const [pmEmojiQuery, setPmEmojiQuery] = useState('');
  const [pmEmojiIdx, setPmEmojiIdx] = useState(0);
  const pmTextareaRef = useRef<HTMLTextAreaElement>(null);
  const pmBottomRef = useRef<HTMLDivElement>(null);
  const pmMentionListRef = useRef<HTMLDivElement>(null);
  const pmEmojiListRef = useRef<HTMLDivElement>(null);
  const pmLastSentAt = useRef(0);
  const [pmThrottled, setPmThrottled] = useState(false);

  function chatGuard(): boolean {
    const now = Date.now();
    if (now - lastSentAt.current < 300) {
      setChatThrottled(true);
      setTimeout(() => setChatThrottled(false), 300);
      return false;
    }
    lastSentAt.current = now;
    return true;
  }

  // Clear mention notification when chat opens
  useEffect(() => { clearMention(); }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomState?.chat]);

  // PM: scroll to bottom when conversation opens or gets new messages
  const pmConvoKey = pmSelectedPlayer && myPlayerId
    ? [myPlayerId, pmSelectedPlayer.id].sort().join('-')
    : null;
  const pmConvoMessages = pmConvoKey ? (privateMessages[pmConvoKey] ?? []) : [];

  useEffect(() => {
    pmBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [pmConvoMessages.length, pmSelectedPlayer]);

  // PM: auto-resize textarea
  useEffect(() => {
    const ta = pmTextareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 80) + 'px';
  }, [pmMsg]);

  // PM: clear unreads when conversation opens
  useEffect(() => {
    if (pmSelectedPlayer) {
      clearPmUnread(pmSelectedPlayer.id);
    }
  }, [pmSelectedPlayer, clearPmUnread]);

  // PM: scroll selected item into view in popups
  useEffect(() => {
    if (pmMentionOpen && pmMentionListRef.current) {
      const el = pmMentionListRef.current.children[pmMentionIdx] as HTMLElement;
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [pmMentionIdx, pmMentionOpen]);
  useEffect(() => {
    if (pmEmojiOpen && pmEmojiListRef.current) {
      const el = pmEmojiListRef.current.children[pmEmojiIdx] as HTMLElement;
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [pmEmojiIdx, pmEmojiOpen]);

  // Close settings on outside click
  useEffect(() => {
    if (!settingsOpen) return;
    const h = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) setSettingsOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [settingsOpen]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 100) + 'px';
  }, [message]);

  // Scroll selected item into view in popups
  useEffect(() => {
    if (mentionOpen && mentionListRef.current) {
      const el = mentionListRef.current.children[mentionIdx] as HTMLElement;
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [mentionIdx, mentionOpen]);

  useEffect(() => {
    if (emojiOpen && emojiListRef.current) {
      const el = emojiListRef.current.children[emojiIdx] as HTMLElement;
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [emojiIdx, emojiOpen]);

  if (!roomState) return null;

  const isHost = roomState.hostId === myPlayerId;
  const me = roomState.players.find(p => p.id === myPlayerId);
  const chatBlocked = (me?.muteChat ?? false) && !isHost;
  const seatedPlayers = roomState.players.filter(p => p.seatIndex >= 0);

  // ── PM helpers ────────────────────────────────────────────────────────────
  const otherPlayers = roomState.players.filter(p => p.id !== myPlayerId && !p.isBot);
  const pmSortedPlayers = [...otherPlayers].sort((a, b) => {
    const keyA = myPlayerId ? [myPlayerId, a.id].sort().join('-') : '';
    const keyB = myPlayerId ? [myPlayerId, b.id].sort().join('-') : '';
    const lastA = (privateMessages[keyA] ?? []).at(-1)?.timestamp ?? 0;
    const lastB = (privateMessages[keyB] ?? []).at(-1)?.timestamp ?? 0;
    return lastB - lastA;
  });

  const totalPmUnread = Object.values(pmUnread).reduce((a, b) => a + b, 0);

  function pmChatGuard(): boolean {
    const now = Date.now();
    if (now - pmLastSentAt.current < 300) {
      setPmThrottled(true);
      setTimeout(() => setPmThrottled(false), 300);
      return false;
    }
    pmLastSentAt.current = now;
    return true;
  }

  const doPmSend = () => {
    if (pmMsg.trim() && socket && pmSelectedPlayer) {
      if (!pmChatGuard()) return;
      socket.emit('pm-send', { toPlayerId: pmSelectedPlayer.id, text: pmMsg });
      setPmMsg('');
      setPmMentionOpen(false);
      setPmEmojiOpen(false);
    }
  };

  const selectPmMention = (name: string) => {
    const ta = pmTextareaRef.current;
    if (!ta) return;
    const cursor = ta.selectionStart ?? pmMsg.length;
    const before = pmMsg.slice(0, cursor);
    const after = pmMsg.slice(cursor);
    const lastAt = before.lastIndexOf('@');
    const replaced = before.slice(0, lastAt) + `@${name} `;
    setPmMsg(replaced + after);
    setPmMentionOpen(false);
    setPmEmojiOpen(false);
    setTimeout(() => { ta.focus(); ta.setSelectionRange(replaced.length, replaced.length); }, 0);
  };

  const selectPmEmoji = (emoji: string) => {
    const ta = pmTextareaRef.current;
    if (!ta) return;
    const cursor = ta.selectionStart ?? pmMsg.length;
    const before = pmMsg.slice(0, cursor);
    const after = pmMsg.slice(cursor);
    const newBefore = before.replace(/:([a-zA-Z0-9_]*)$/, emoji);
    setPmMsg(newBefore + after);
    setPmEmojiOpen(false);
    setTimeout(() => { ta.focus(); ta.setSelectionRange(newBefore.length, newBefore.length); }, 0);
  };

  const handlePmChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart ?? val.length;
    const before = val.slice(0, cursor);

    const completedEmoji = before.match(/:([a-zA-Z0-9_]+):$/);
    if (completedEmoji) {
      const found = EMOJI_LIST.find(em => em.name === completedEmoji[1]);
      if (found) {
        const newBefore = before.slice(0, before.length - completedEmoji[0].length) + found.emoji;
        const newVal = newBefore + val.slice(cursor);
        setPmMsg(newVal);
        setPmEmojiOpen(false);
        setPmMentionOpen(false);
        setTimeout(() => { if (pmTextareaRef.current) pmTextareaRef.current.setSelectionRange(newBefore.length, newBefore.length); }, 0);
        return;
      }
    }

    setPmMsg(val);

    const lastAt = before.lastIndexOf('@');
    if (lastAt >= 0) {
      const charBefore = lastAt > 0 ? before[lastAt - 1] : ' ';
      if (/[\s\n]/.test(charBefore) || lastAt === 0) {
        const query = before.slice(lastAt + 1);
        if (!query.includes('\n')) {
          setPmMentionQuery(query);
          setPmMentionOpen(true);
          setPmMentionIdx(0);
          setPmEmojiOpen(false);
          return;
        }
      }
    }
    setPmMentionOpen(false);

    const colonMatch = before.match(/:([a-zA-Z0-9_]*)$/);
    if (colonMatch && !before.endsWith('::')) {
      setPmEmojiQuery(colonMatch[1]);
      setPmEmojiOpen(true);
      setPmEmojiIdx(0);
      return;
    }
    setPmEmojiOpen(false);
  };

  const handlePmKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const pmMentionResults = seatedPlayers.filter(p => p.name.toLowerCase().startsWith(pmMentionQuery.toLowerCase())).slice(0, 8);
    const pmEmojiResults = pmEmojiOpen ? (pmEmojiQuery ? EMOJI_LIST.filter(em => em.name.includes(pmEmojiQuery.toLowerCase())) : EMOJI_LIST).slice(0, 24) : [];
    const showPmMention = pmMentionOpen && pmMentionResults.length > 0;
    const showPmEmoji = pmEmojiOpen && !showPmMention;

    if (showPmMention) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setPmMentionIdx(i => Math.min(i + 1, pmMentionResults.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setPmMentionIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); if (pmMentionResults[pmMentionIdx]) selectPmMention(pmMentionResults[pmMentionIdx].name); return; }
      if (e.key === 'Escape') { e.preventDefault(); setPmMentionOpen(false); return; }
    }
    if (showPmEmoji) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setPmEmojiIdx(i => Math.min(i + 1, pmEmojiResults.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setPmEmojiIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); if (pmEmojiResults[pmEmojiIdx]) selectPmEmoji(pmEmojiResults[pmEmojiIdx].emoji); return; }
      if (e.key === 'Escape') { e.preventDefault(); setPmEmojiOpen(false); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doPmSend(); }
  };

  const pmMentionResults = seatedPlayers.filter(p => p.name.toLowerCase().startsWith(pmMentionQuery.toLowerCase())).slice(0, 8);
  const pmEmojiResults = pmEmojiOpen ? (pmEmojiQuery ? EMOJI_LIST.filter(em => em.name.includes(pmEmojiQuery.toLowerCase())) : EMOJI_LIST).slice(0, 24) : [];
  const shouldShowPmMention = pmMentionOpen && pmMentionResults.length > 0;
  const shouldShowPmEmoji = pmEmojiOpen && !shouldShowPmMention;
  const pmShowPreview = hasMarkdownSyntax(pmMsg) && pmMsg.trim().length > 0;

  const mentionResults = mentionOpen
    ? seatedPlayers.filter(p => p.name.toLowerCase().startsWith(mentionQuery.toLowerCase())).slice(0, 8)
    : [];

  const emojiResults = emojiOpen
    ? (emojiQuery ? EMOJI_LIST.filter(e => e.name.includes(emojiQuery.toLowerCase())) : EMOJI_LIST).slice(0, 24)
    : [];

  const shouldShowMention = mentionOpen && mentionResults.length > 0;
  const shouldShowEmoji = emojiOpen && !shouldShowMention;

  // ── Handlers ──────────────────────────────────────────────────────────────

  const toggleGameLogs = () => {
    setShowGameLogs(v => {
      const next = !v;
      try { localStorage.setItem('chat-show-game-logs', String(next)); } catch {}
      return next;
    });
  };

  const selectMention = (name: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const cursor = ta.selectionStart ?? message.length;
    const before = message.slice(0, cursor);
    const after = message.slice(cursor);
    // Replace from the last @ to cursor with @Name 
    const lastAt = before.lastIndexOf('@');
    const replaced = before.slice(0, lastAt) + `@${name} `;
    const newMsg = replaced + after;
    setMessage(newMsg);
    setMentionOpen(false);
    setEmojiOpen(false);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(replaced.length, replaced.length);
    }, 0);
  };

  const selectEmoji = (emoji: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const cursor = ta.selectionStart ?? message.length;
    const before = message.slice(0, cursor);
    const after = message.slice(cursor);
    const newBefore = before.replace(/:([a-zA-Z0-9_]*)$/, emoji);
    const newMsg = newBefore + after;
    setMessage(newMsg);
    setEmojiOpen(false);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(newBefore.length, newBefore.length);
    }, 0);
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart ?? val.length;
    const before = val.slice(0, cursor);

    // 1. Auto-complete :name: patterns as they are closed
    const completedEmoji = before.match(/:([a-zA-Z0-9_]+):$/);
    if (completedEmoji) {
      const found = EMOJI_LIST.find(em => em.name === completedEmoji[1]);
      if (found) {
        const newBefore = before.slice(0, before.length - completedEmoji[0].length) + found.emoji;
        const newVal = newBefore + val.slice(cursor);
        setMessage(newVal);
        setEmojiOpen(false);
        setMentionOpen(false);
        setTimeout(() => {
          if (textareaRef.current) textareaRef.current.setSelectionRange(newBefore.length, newBefore.length);
        }, 0);
        return;
      }
    }

    setMessage(val);

    // 2. @ mention detection — find last @ that's at start of word
    const lastAt = before.lastIndexOf('@');
    if (lastAt >= 0) {
      const charBefore = lastAt > 0 ? before[lastAt - 1] : ' ';
      if (/[\s\n]/.test(charBefore) || lastAt === 0) {
        const query = before.slice(lastAt + 1);
        if (!query.includes('\n')) {
          setMentionQuery(query);
          setMentionOpen(true);
          setMentionIdx(0);
          setEmojiOpen(false);
          return;
        }
      }
    }
    setMentionOpen(false);

    // 3. : emoji detection — text ends with :word (no space in word)
    const colonMatch = before.match(/:([a-zA-Z0-9_]*)$/);
    if (colonMatch && !before.endsWith('::')) {
      setEmojiQuery(colonMatch[1]);
      setEmojiOpen(true);
      setEmojiIdx(0);
      return;
    }
    setEmojiOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Navigate / select in mention popup
    if (shouldShowMention) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIdx(i => Math.min(i + 1, mentionResults.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIdx(i => Math.max(i - 1, 0));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (mentionResults[mentionIdx]) selectMention(mentionResults[mentionIdx].name);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionOpen(false);
        return;
      }
    }

    // Navigate / select in emoji popup
    if (shouldShowEmoji) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setEmojiIdx(i => Math.min(i + 1, emojiResults.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setEmojiIdx(i => Math.max(i - 1, 0));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (emojiResults[emojiIdx]) selectEmoji(emojiResults[emojiIdx].emoji);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setEmojiOpen(false);
        return;
      }
    }

    // Send on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      doSend();
    }
  };

  const doSend = () => {
    if (message.trim() && socket) {
      if (!chatGuard()) return;
      socket.emit('chat-message', { text: message });
      setMessage('');
      setMentionOpen(false);
      setEmojiOpen(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doSend();
  };

  const showPreview = hasMarkdownSyntax(message) && message.trim().length > 0;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: 'var(--ui-panel-bg)', backdropFilter: 'blur(22px)', WebkitBackdropFilter: 'blur(22px)' }}>

      {/* Chat Guide Modal */}
      {guideOpen && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center p-3"
          style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
          onMouseDown={e => { if (e.target === e.currentTarget) setGuideOpen(false); }}
        >
          <div
            className="w-full max-w-xs rounded-2xl border overflow-hidden flex flex-col"
            style={{ background: 'var(--ui-panel-modal)', borderColor: 'var(--ui-border)', maxHeight: '88%' }}
          >
            {/* Guide header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8 shrink-0">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-cyan-400" />
                <span className="text-sm font-bold text-white">Chat Guide</span>
              </div>
              <button
                onClick={() => setGuideOpen(false)}
                className="w-6 h-6 flex items-center justify-center rounded text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {/* Guide body */}
            <div className="overflow-y-auto px-4 py-3 space-y-5 text-[12px] leading-relaxed">

              {/* Mentions */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="text-base">👤</span>
                  <span className="font-bold text-white/90 text-[13px]">Mentioning Players</span>
                </div>
                <p style={{ color: 'var(--ui-text-icon)' }} className="mb-2">
                  Type <code className="rounded px-1 py-0.5 font-mono text-cyan-300" style={{ background: 'rgba(0,212,255,0.1)' }}>@</code> followed by a player's name to mention them. A popup will appear — use arrow keys or click to select.
                </p>
                <div className="rounded-lg px-3 py-2 font-mono text-[11px]" style={{ background: 'var(--ui-surface)', color: 'var(--ui-text-dim)', border: '1px solid var(--ui-border-dim)' }}>
                  @Alice nice bluff!
                </div>
                <p className="mt-1.5" style={{ color: 'var(--ui-text-faint)' }}>
                  Mentioned players hear a sound and see their favicon flash — even if the chat is closed.
                </p>
              </div>

              {/* Emojis */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="text-base">😊</span>
                  <span className="font-bold text-white/90 text-[13px]">Emoji Picker</span>
                </div>
                <p style={{ color: 'var(--ui-text-icon)' }} className="mb-2">
                  Type <code className="rounded px-1 py-0.5 font-mono text-purple-300" style={{ background: 'rgba(168,85,247,0.1)' }}>:</code> followed by a keyword to search. Pick from the popup or finish typing the full name and add a closing <code className="rounded px-1 py-0.5 font-mono text-purple-300" style={{ background: 'rgba(168,85,247,0.1)' }}>:</code> to auto-insert.
                </p>
                <div className="rounded-lg px-3 py-2 font-mono text-[11px] space-y-1" style={{ background: 'var(--ui-surface)', color: 'var(--ui-text-dim)', border: '1px solid var(--ui-border-dim)' }}>
                  <div>:fire: → 🔥</div>
                  <div>:cards: → 🃏</div>
                  <div>:crown: → 👑</div>
                  <div>:money_bag: → 💰</div>
                </div>
              </div>

              {/* Color */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="text-base">🎨</span>
                  <span className="font-bold text-white/90 text-[13px]">Colored Text</span>
                </div>
                <p style={{ color: 'var(--ui-text-icon)' }} className="mb-2">
                  Wrap text with <code className="rounded px-1 py-0.5 font-mono text-pink-300" style={{ background: 'rgba(236,72,153,0.1)' }}>$</code> signs and use a color name <em>or</em> hex code (without <code className="rounded px-1 py-0.5 font-mono text-pink-300" style={{ background: 'rgba(236,72,153,0.1)' }}>#</code>) after the second <code className="rounded px-1 py-0.5 font-mono text-pink-300" style={{ background: 'rgba(236,72,153,0.1)' }}>$</code>. Color names are case-insensitive.
                </p>
                <div className="rounded-lg px-3 py-2 font-mono text-[11px] space-y-1" style={{ background: 'var(--ui-surface)', color: 'var(--ui-text-dim)', border: '1px solid var(--ui-border-dim)' }}>
                  <div><span style={{ color: 'var(--ui-text-faint)' }}>$nice hand$gold</span><span className="ml-2">→</span> <span style={{ color: '#ffd700' }}>nice hand</span></div>
                  <div><span style={{ color: 'var(--ui-text-faint)' }}>$all in!$crimson</span><span className="ml-2">→</span> <span style={{ color: '#dc143c' }}>all in!</span></div>
                  <div><span style={{ color: 'var(--ui-text-faint)' }}>$wow$00ff88</span><span className="ml-2">→</span> <span style={{ color: '#00ff88' }}>wow</span></div>
                </div>
                {/* Palette toggle */}
                <button
                  onClick={() => setPaletteOpen(v => !v)}
                  className="mt-2 w-full flex items-center justify-between px-3 py-2 rounded-lg text-[11px] font-semibold transition-colors"
                  style={{
                    background: paletteOpen ? 'rgba(236,72,153,0.1)' : 'var(--ui-surface)',
                    border: '1px solid var(--ui-border-dim)',
                    color: paletteOpen ? '#f9a8d4' : 'var(--ui-text-icon)',
                  }}
                >
                  <span>🖌️ Show all color names ({Object.keys(COLOR_NAMES).length})</span>
                  <span style={{ fontSize: 10 }}>{paletteOpen ? '▲' : '▼'}</span>
                </button>
                {paletteOpen && (
                  <div
                    className="mt-1 rounded-lg p-2 max-h-48 overflow-y-auto"
                    style={{ background: 'var(--ui-surface-md)', border: '1px solid var(--ui-border-dim)' }}
                  >
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(COLOR_NAMES).map(([name, hex]) => (
                        <button
                          key={name}
                          title={`$text$${name}`}
                          onMouseDown={e => {
                            e.preventDefault();
                            // Insert example into textarea
                            const ta = textareaRef.current;
                            if (!ta) return;
                            const insert = `$text$${name} `;
                            const pos = ta.selectionStart ?? message.length;
                            const newMsg = message.slice(0, pos) + insert + message.slice(pos);
                            setMessage(newMsg);
                            setGuideOpen(false);
                            setTimeout(() => {
                              ta.focus();
                              ta.setSelectionRange(pos + insert.length, pos + insert.length);
                            }, 50);
                          }}
                          className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono transition-opacity hover:opacity-80"
                          style={{
                            background: 'rgba(255,255,255,0.05)',
                            border: `1px solid #${hex}55`,
                            color: `#${hex}`,
                          }}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 inline-block"
                            style={{ background: `#${hex}` }}
                          />
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <p className="mt-1.5" style={{ color: 'var(--ui-text-faint)' }}>
                  Hex codes (3 or 6 digits) also work. Coloring can be combined with other formatting.
                </p>
              </div>

              {/* Markdown */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="text-base">✍️</span>
                  <span className="font-bold text-white/90 text-[13px]">Text Formatting</span>
                </div>
                <p style={{ color: 'var(--ui-text-icon)' }} className="mb-2">
                  A live preview appears above the box whenever your message contains formatting.
                </p>
                <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--ui-border-dim)' }}>
                  {[
                    ['**bold**', 'bold text'],
                    ['*italic*', 'italic text'],
                    ['__underline__', 'underlined'],
                    ['~~strikethrough~~', 'crossed out'],
                    ['`inline code`', 'monospace snippet'],
                    ['``` code block ```', 'multi-line code'],
                    ['- item', 'bullet list'],
                    ['> text', 'blockquote'],
                  ].map(([syntax, label], i) => (
                    <div
                      key={syntax}
                      className="flex items-center gap-3 px-3 py-1.5"
                      style={{
                        background: i % 2 === 0 ? 'var(--ui-surface)' : 'transparent',
                        borderTop: i > 0 ? '1px solid var(--ui-border-faint)' : 'none',
                      }}
                    >
                      <code className="font-mono text-[10px] shrink-0" style={{ color: 'rgba(0,212,255,0.8)', minWidth: 110 }}>{syntax}</code>
                      <span style={{ color: 'var(--ui-text-dim)' }} className="text-[11px]">{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tips */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="text-base">💡</span>
                  <span className="font-bold text-white/90 text-[13px]">Tips</span>
                </div>
                <ul className="space-y-1.5" style={{ color: 'var(--ui-text-faint)' }}>
                  <li className="flex gap-2"><span className="text-white/20 shrink-0">•</span>Press <kbd className="rounded px-1 font-mono text-[10px]" style={{ background: 'var(--ui-surface-md)', color: 'var(--ui-text-dim)' }}>Enter</kbd> to send, <kbd className="rounded px-1 font-mono text-[10px]" style={{ background: 'var(--ui-surface-md)', color: 'var(--ui-text-dim)' }}>Shift+Enter</kbd> for a new line</li>
                  <li className="flex gap-2"><span className="text-white/20 shrink-0">•</span><kbd className="rounded px-1 font-mono text-[10px]" style={{ background: 'var(--ui-surface-md)', color: 'var(--ui-text-dim)' }}>Tab</kbd> or <kbd className="rounded px-1 font-mono text-[10px]" style={{ background: 'var(--ui-surface-md)', color: 'var(--ui-text-dim)' }}>↑↓</kbd> navigate the mention and emoji popups</li>
                  <li className="flex gap-2"><span className="text-white/20 shrink-0">•</span><kbd className="rounded px-1 font-mono text-[10px]" style={{ background: 'var(--ui-surface-md)', color: 'var(--ui-text-dim)' }}>Esc</kbd> closes any open popup</li>
                  <li className="flex gap-2"><span className="text-white/20 shrink-0">•</span>Game log messages can be hidden from the settings gear</li>
                </ul>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="h-10 shrink-0 flex items-center justify-between px-3 border-b border-white/8 gap-2">
        <span className="text-xs font-bold text-white/50 uppercase tracking-widest">Chat</span>
        <div className="flex items-center gap-1 ml-auto">
          {/* PM button */}
          <button
            onClick={() => {
              const next = !pmOpen;
              setPmOpen(next);
              if (!next) { setPmSelectedPlayer(null); }
              if (next) clearPmUnread();
            }}
            className={cn(
              'relative h-7 px-2 flex items-center justify-center rounded transition-colors text-[11px] font-black tracking-wider',
              pmOpen ? 'text-pink-400 bg-pink-500/15' : 'text-white/30 hover:text-white/60 hover:bg-white/5',
            )}
            title="Private Messages"
          >
            PM
            {hasPmNotif && !pmOpen && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-3.5 rounded-full bg-pink-500 text-[8px] flex items-center justify-center text-white font-black px-0.5 leading-none">
                {totalPmUnread > 9 ? '9+' : totalPmUnread}
              </span>
            )}
          </button>
          {/* Settings dropdown */}
          <div className="relative" ref={settingsRef}>
            <button
              onClick={() => setSettingsOpen(v => !v)}
              className={cn(
                'w-7 h-7 flex items-center justify-center rounded transition-colors',
                settingsOpen ? 'text-cyan-400 bg-cyan-500/10' : 'text-white/30 hover:text-white/60 hover:bg-white/5',
              )}
              title="Chat Settings"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            {settingsOpen && (
              <div
                className="absolute top-8 right-0 z-50 rounded-xl border shadow-2xl overflow-hidden py-1"
                style={{ width: 196, background: 'var(--ui-panel-modal)', borderColor: 'var(--ui-border)', backdropFilter: 'blur(12px)' }}
              >
                <button
                  onClick={() => { toggleGameLogs(); setSettingsOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-white/6 text-left"
                  style={{ color: 'var(--ui-text-dim)' }}
                >
                  <span
                    className="w-3.5 h-3.5 flex items-center justify-center shrink-0 rounded border text-[9px] font-black"
                    style={{
                      borderColor: showGameLogs ? '#00d4ff' : 'rgba(255,255,255,0.2)',
                      background: showGameLogs ? 'rgba(0,212,255,0.15)' : 'transparent',
                      color: showGameLogs ? '#00d4ff' : 'transparent',
                    }}
                  >✓</span>
                  Show Game Logs
                </button>
                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '2px 0' }} />
                <button
                  onClick={() => { setGuideOpen(true); setSettingsOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-white/6 text-left"
                  style={{ color: 'var(--ui-text-dim)' }}
                >
                  <HelpCircle className="w-3.5 h-3.5 shrink-0 text-white/40" />
                  Chat Guide
                </button>
                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '2px 0' }} />
                <button
                  onClick={() => { setClearedCount(roomState?.chat.length ?? 0); setSettingsOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-red-500/10 text-left"
                  style={{ color: 'rgba(255,100,100,0.75)' }}
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  Clear Chat
                </button>
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded text-white/25 hover:text-white/60 hover:bg-white/5 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ── PM Panel ─────────────────────────────────────────────────────── */}
      <div
        style={{
          height: pmOpen ? '50%' : 0,
          flexShrink: 0,
          overflow: 'hidden',
          transition: 'height 0.32s cubic-bezier(0.4,0,0.2,1)',
          borderBottom: pmOpen ? '1px solid rgba(255,255,255,0.08)' : 'none',
        }}
      >
        <div className="h-full flex flex-col" style={{ background: 'rgba(20,10,30,0.55)' }}>
          {/* PM Sub-header */}
          <div className="h-9 shrink-0 flex items-center gap-2 px-3 border-b border-white/8">
            {pmSelectedPlayer ? (
              <>
                <button
                  onClick={() => { setPmSelectedPlayer(null); }}
                  className="w-6 h-6 flex items-center justify-center rounded text-white/40 hover:text-white/70 hover:bg-white/6 transition-colors shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0"
                  style={{ background: 'rgba(236,72,153,0.25)', color: '#f472b6' }}>
                  {pmSelectedPlayer.name[0]?.toUpperCase()}
                </span>
                <span className="text-xs font-bold text-white/80 truncate">{pmSelectedPlayer.name}</span>
                <span className="ml-auto text-[9px] text-pink-400/60 uppercase tracking-widest font-bold">DM</span>
              </>
            ) : (
              <>
                <MessageSquare className="w-3.5 h-3.5 text-pink-400/70 shrink-0" />
                <span className="text-xs font-bold text-white/50 uppercase tracking-widest">Messages</span>
                {hasPmNotif && (
                  <span className="ml-1 min-w-[16px] h-4 rounded-full bg-pink-500 text-[8px] flex items-center justify-center text-white font-black px-1">
                    {totalPmUnread}
                  </span>
                )}
              </>
            )}
          </div>

          {/* PM Content */}
          {!pmSelectedPlayer ? (
            // ── Conversation list ─────────────────────────────────────────
            <div className="flex-1 overflow-y-auto">
              {pmSortedPlayers.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2 px-4 text-center">
                  <MessageSquare className="w-8 h-8 text-white/10" />
                  <p className="text-[11px] text-white/30">No other players in the room yet</p>
                </div>
              ) : (
                <div className="py-1">
                  {pmSortedPlayers.map(player => {
                    const key = myPlayerId ? [myPlayerId, player.id].sort().join('-') : '';
                    const msgs = privateMessages[key] ?? [];
                    const lastMsg = msgs.at(-1);
                    const unread = pmUnread[player.id] ?? 0;
                    const ts = lastMsg?.timestamp;
                    const timeStr = ts ? new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

                    return (
                      <button
                        key={player.id}
                        onClick={() => { setPmSelectedPlayer({ id: player.id, name: player.name }); clearPmUnread(player.id); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-white/5 active:bg-white/8"
                      >
                        {/* Avatar */}
                        <div className="relative shrink-0">
                          <span
                            className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-black shrink-0"
                            style={{ background: 'rgba(236,72,153,0.18)', color: '#f472b6', border: '1px solid rgba(236,72,153,0.25)' }}
                          >
                            {player.name[0]?.toUpperCase()}
                          </span>
                          {player.connected && (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-green-500 border border-black" />
                          )}
                        </div>
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[12px] font-semibold text-white/90 truncate">{player.name}</span>
                            {timeStr && <span className="text-[10px] text-white/30 shrink-0">{timeStr}</span>}
                          </div>
                          <div className="text-[11px] text-white/40 truncate mt-0.5">
                            {lastMsg
                              ? (lastMsg.fromPlayerId === myPlayerId ? `You: ${lastMsg.text}` : lastMsg.text)
                              : <span className="italic text-white/25">No messages yet — tap to chat</span>
                            }
                          </div>
                        </div>
                        {/* Unread badge */}
                        {unread > 0 && (
                          <span className="shrink-0 min-w-[18px] h-[18px] rounded-full bg-pink-500 text-[9px] flex items-center justify-center text-white font-black px-1">
                            {unread > 9 ? '9+' : unread}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            // ── Open conversation ─────────────────────────────────────────
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5 min-h-0">
                {pmConvoMessages.length === 0 && (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-[11px] text-white/25 italic">Send your first message to {pmSelectedPlayer.name}</p>
                  </div>
                )}
                {pmConvoMessages.map((msg, idx) => {
                  const isMe = msg.fromPlayerId === myPlayerId;
                  const prevMsg = pmConvoMessages[idx - 1];
                  const showName = !prevMsg || prevMsg.fromPlayerId !== msg.fromPlayerId;
                  return (
                    <div key={msg.id} className={cn('flex flex-col', isMe ? 'items-end' : 'items-start', showName ? 'mt-1' : 'mt-0.5')}>
                      {showName && !isMe && (
                        <span className="text-[10px] font-semibold mb-0.5 px-1" style={{ color: '#f472b6' }}>
                          {msg.fromName}
                        </span>
                      )}
                      <div
                        className={cn('px-2.5 py-1.5 rounded-lg text-xs max-w-[92%]', isMe ? 'rounded-tr-none' : 'rounded-tl-none')}
                        style={
                          isMe
                            ? { background: 'linear-gradient(135deg,#a855f7,#ec4899)', color: '#fff', fontWeight: 500 }
                            : { background: 'rgba(236,72,153,0.08)', color: 'var(--ui-text)', border: '1px solid rgba(236,72,153,0.18)' }
                        }
                      >
                        {parseMarkdown(msg.text, playerName ?? undefined, seatedPlayers.map(p => p.name), isMe)}
                      </div>
                    </div>
                  );
                })}
                <div ref={pmBottomRef} />
              </div>

              {/* PM Input */}
              <div className="shrink-0 border-t border-white/6">
                {/* Markdown preview */}
                {pmShowPreview && (
                  <div className="px-3 pt-2 pb-2 border-b border-white/6" style={{ background: 'var(--ui-surface)' }}>
                    <div className="text-[9px] text-white/25 mb-1.5 uppercase tracking-widest font-bold">Preview</div>
                    <div className="flex justify-end">
                      <div className="px-2.5 py-1.5 rounded-lg rounded-tr-none text-xs max-w-[92%]"
                        style={{ background: 'linear-gradient(135deg,#a855f7,#ec4899)', color: '#fff', fontWeight: 500 }}>
                        {parseMarkdown(pmMsg, playerName ?? undefined, seatedPlayers.map(p => p.name))}
                      </div>
                    </div>
                  </div>
                )}

                {/* PM Mention popup */}
                {shouldShowPmMention && (
                  <div className="mx-2 mb-1 rounded-xl border border-white/10 overflow-hidden"
                    style={{ background: 'var(--ui-panel-modal)', backdropFilter: 'blur(12px)' }}>
                    <div className="text-[9px] text-white/25 px-2.5 pt-2 pb-0.5 uppercase tracking-widest font-bold">Mention a player</div>
                    <div ref={pmMentionListRef}>
                      {pmMentionResults.map((p, idx) => (
                        <button key={p.id} onMouseDown={e => { e.preventDefault(); selectPmMention(p.name); }}
                          className={cn('w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-xs transition-colors',
                            idx === pmMentionIdx ? 'bg-pink-500/15 text-pink-300' : 'text-white/70 hover:bg-white/6')}>
                          <span className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                            style={{ background: 'rgba(236,72,153,0.2)', color: '#f472b6' }}>
                            {p.name[0]?.toUpperCase()}
                          </span>
                          <span className="font-semibold" style={{ color: 'var(--ui-text)' }}>{p.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* PM Emoji popup */}
                {shouldShowPmEmoji && pmEmojiResults.length > 0 && (
                  <div className="mx-2 mb-1 rounded-xl border border-white/10 overflow-hidden"
                    style={{ background: 'var(--ui-panel-modal)', backdropFilter: 'blur(12px)' }}>
                    <div className="text-[9px] text-white/25 px-2.5 pt-2 pb-0.5 uppercase tracking-widest font-bold">
                      {pmEmojiQuery ? `Emoji: ${pmEmojiQuery}` : 'Emojis'}
                    </div>
                    <div ref={pmEmojiListRef} className="max-h-[120px] overflow-y-auto">
                      {pmEmojiResults.map((em, idx) => (
                        <button key={em.name} onMouseDown={e => { e.preventDefault(); selectPmEmoji(em.emoji); }}
                          className={cn('w-full flex items-center gap-2.5 px-2.5 py-1 text-left text-xs transition-colors',
                            idx === pmEmojiIdx ? 'bg-pink-500/15 text-pink-200' : 'text-white/70 hover:bg-white/6')}>
                          <span className="text-lg leading-none w-6 text-center">{em.emoji}</span>
                          <span className="font-mono text-[10px] text-white/50">:{em.name}:</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* PM input row */}
                <form onSubmit={e => { e.preventDefault(); doPmSend(); }} className="p-2 flex gap-1.5 items-end">
                  <textarea
                    ref={pmTextareaRef}
                    value={pmMsg}
                    onChange={handlePmChange}
                    onKeyDown={handlePmKeyDown}
                    placeholder={pmThrottled ? 'Slow down…' : `Message ${pmSelectedPlayer.name}…`}
                    rows={1}
                    className="flex-1 resize-none rounded-lg px-2.5 py-1.5 text-xs text-white outline-none border transition-colors placeholder:text-white/35"
                    style={{
                      minHeight: 32,
                      maxHeight: 80,
                      lineHeight: '1.4',
                      overflowY: 'auto',
                      background: pmThrottled ? 'rgba(251,146,60,0.07)' : 'rgba(236,72,153,0.06)',
                      borderColor: pmThrottled ? 'rgba(251,146,60,0.45)' : 'rgba(236,72,153,0.25)',
                      color: 'var(--ui-text)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!pmMsg.trim() || pmThrottled}
                    className="h-8 w-8 shrink-0 rounded-md flex items-center justify-center transition-all disabled:opacity-35 hover:brightness-110"
                    style={{ background: pmThrottled ? 'rgba(251,146,60,0.5)' : 'linear-gradient(135deg,#a855f7,#ec4899)' }}
                    title={pmThrottled ? 'Slow down…' : undefined}
                  >
                    <Send className="w-3.5 h-3.5 text-white" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Global Chat ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2 min-h-0">
        {(() => {
          const visibleChat = roomState.chat.slice(clearedCount);
          return visibleChat.map((msg, idx) => {
          const isMe = msg.playerId === myPlayerId || (!msg.isSystem && !!playerName && msg.playerName === playerName);

          if (msg.isSystem) {
            if (!showGameLogs) return null;
            const isWin = msg.text.includes('🏆') || msg.text.includes('wins') || msg.text.includes('split');
            return (
              <div
                key={msg.id}
                className={cn('text-[11px] text-center py-0.5 px-2 rounded', isWin ? 'text-yellow-400 font-bold bg-yellow-400/8' : 'italic')}
                style={isWin ? {} : { color: 'rgba(56,189,248,0.65)' }}
              >
                {msg.text}
              </div>
            );
          }

          // Hide name label only when the immediately preceding message (ignoring
          // system messages that are hidden) is from the same player. If there is
          // any system message between two messages from the same player, show the
          // name again so the author is clear after the interruption.
          const prevNonSystem = visibleChat.slice(0, idx).filter(m => !m.isSystem).at(-1);
          const immediatelyPrev = visibleChat[idx - 1];
          const interruptedBySystem = immediatelyPrev?.isSystem ?? false;
          const showName = !prevNonSystem || prevNonSystem.playerId !== msg.playerId || interruptedBySystem;

          const isMentioned = !isMe && !!playerName && (() => {
            const escaped = playerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return new RegExp(`@${escaped}(?:[\\s.,!?;:"')\\]]|$)`, 'i').test(msg.text);
          })();

          return (
            <div key={msg.id} className={cn('flex flex-col', isMe ? 'items-end' : 'items-start', showName ? 'mt-1' : 'mt-0.5')}>
              {showName && (
                <span className="text-[10px] font-semibold mb-0.5 px-1" style={{ color: 'var(--ui-text-dim)' }}>
                  {msg.playerName}
                </span>
              )}
              <div
                className={cn('px-2.5 py-1.5 rounded-lg text-xs max-w-[92%]', isMe ? 'rounded-tr-none' : 'rounded-tl-none')}
                style={
                  isMe
                    ? { background: 'linear-gradient(135deg,#00d4ff,#0ea5e9)', color: '#000', fontWeight: 500 }
                    : isMentioned
                      ? { background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.3)', color: 'var(--ui-text)' }
                      : { background: 'var(--ui-surface-md)', color: 'var(--ui-text)', border: '1px solid var(--ui-border-dim)' }
                }
              >
                {parseMarkdown(msg.text, playerName ?? undefined, seatedPlayers.map(p => p.name), isMe)}
              </div>
            </div>
          );
        });
        })()}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      {chatBlocked ? (
        <div className="shrink-0 px-3 py-2.5 border-t border-white/8 text-center text-[11px]" style={{ color: 'var(--ui-text-ghost)' }}>
          You have been muted by the host
        </div>
      ) : (
        <div className="shrink-0 border-t border-white/8">
          {/* Markdown preview */}
          {showPreview && (
            <div
              className="px-3 pt-2 pb-2 border-b border-white/6"
              style={{ background: 'var(--ui-surface)' }}
            >
              <div className="text-[9px] text-white/25 mb-1.5 uppercase tracking-widest font-bold">Preview</div>
              <div className="flex justify-end">
                <div
                  className="px-2.5 py-1.5 rounded-lg rounded-tr-none text-xs max-w-[92%]"
                  style={{
                    background: 'linear-gradient(135deg,#00d4ff,#0ea5e9)',
                    color: '#000',
                    fontWeight: 500,
                  }}
                >
                  {parseMarkdown(message, playerName ?? undefined, seatedPlayers.map(p => p.name))}
                </div>
              </div>
            </div>
          )}

          {/* Mention popup */}
          {shouldShowMention && (
            <div
              className="mx-2 mb-1 rounded-xl border border-white/10 overflow-hidden"
              style={{ background: 'var(--ui-panel-modal)', backdropFilter: 'blur(12px)' }}
            >
              <div className="text-[9px] text-white/25 px-2.5 pt-2 pb-0.5 uppercase tracking-widest font-bold">Mention a player</div>
              <div ref={mentionListRef}>
                {mentionResults.map((p, idx) => (
                  <button
                    key={p.id}
                    onMouseDown={e => { e.preventDefault(); selectMention(p.name); }}
                    className={cn(
                      'w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-xs transition-colors',
                      idx === mentionIdx ? 'bg-cyan-500/15 text-cyan-300' : 'text-white/70 hover:bg-white/6',
                    )}
                  >
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                      style={{ background: 'rgba(0,212,255,0.2)', color: '#00d4ff' }}>
                      {p.name[0]?.toUpperCase()}
                    </span>
                    <span className="font-semibold" style={{ color: 'var(--ui-text)' }}>{p.name}</span>
                    {p.isBot && <span className="ml-auto text-[9px] text-white/25">bot</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Emoji popup */}
          {shouldShowEmoji && emojiResults.length > 0 && (
            <div
              className="mx-2 mb-1 rounded-xl border border-white/10 overflow-hidden"
              style={{ background: 'var(--ui-panel-modal)', backdropFilter: 'blur(12px)' }}
            >
              <div className="text-[9px] text-white/25 px-2.5 pt-2 pb-0.5 uppercase tracking-widest font-bold">
                {emojiQuery ? `Emoji: ${emojiQuery}` : 'Emojis'}
              </div>
              <div ref={emojiListRef} className="max-h-[160px] overflow-y-auto">
                {emojiResults.map((em, idx) => (
                  <button
                    key={em.name}
                    onMouseDown={e => { e.preventDefault(); selectEmoji(em.emoji); }}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-1 text-left text-xs transition-colors',
                      idx === emojiIdx ? 'bg-purple-500/15 text-purple-200' : 'text-white/70 hover:bg-white/6',
                    )}
                  >
                    <span className="text-lg leading-none w-6 text-center">{em.emoji}</span>
                    <span className="font-mono text-[10px] text-white/50">:{em.name}:</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input row */}
          <form onSubmit={handleSubmit} className="p-2 flex gap-1.5 items-end">
            <textarea
              ref={textareaRef}
              value={message}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder={chatThrottled ? 'Slow down…' : 'Say something...'}
              rows={1}
              className="flex-1 resize-none rounded-lg px-2.5 py-1.5 text-xs text-white outline-none border transition-colors placeholder:text-white/45"
              style={{
                minHeight: 32,
                maxHeight: 100,
                lineHeight: '1.4',
                overflowY: 'auto',
                background: chatThrottled ? 'rgba(251,146,60,0.07)' : 'var(--ui-input-bg)',
                borderColor: chatThrottled ? 'rgba(251,146,60,0.45)' : 'var(--ui-border-dim)',
                color: 'var(--ui-text)',
              }}
            />
            <button
              type="submit"
              disabled={!message.trim() || chatThrottled}
              className="h-8 w-8 shrink-0 rounded-md flex items-center justify-center transition-all disabled:opacity-35 hover:brightness-110"
              style={{ background: chatThrottled ? 'rgba(251,146,60,0.5)' : 'linear-gradient(135deg,#00d4ff,#0ea5e9)' }}
              title={chatThrottled ? 'Slow down…' : undefined}
            >
              <Send className="w-3.5 h-3.5 text-black" />
            </button>
          </form>

        </div>
      )}
      </div>{/* end global chat */}
    </div>
  );
}
