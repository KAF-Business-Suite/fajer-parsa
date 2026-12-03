import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { MessageCircle, Send, X } from 'lucide-react'
import { answerChatAssistant, CHAT_ASSISTANT_WHATSAPP } from '../lib/chat-assistant'
import './chat-assistant.css'

type ChatMessage = {
  role: 'user' | 'assistant'
  text: string
  whatsappText?: string
  suggestions?: string[]
}

const QUICK_SUGGESTIONS = ['ویزای ایران', 'تکت و هتل', 'چطور درخواست بدهم؟', 'قیمت چنده؟'] as const
const GREETING =
  'سلام! من دستیار فجر پارسا هستم. از معلومات همین سایت پاسخ می‌دهم؛ قیمت دقیق، شرایط نهایی و صدور ویزا را دفتر تأیید می‌کند. چه کمکی می‌توانم بکنم؟'

function whatsappLink(text: string): string {
  return `https://wa.me/${CHAT_ASSISTANT_WHATSAPP}?text=${encodeURIComponent(text)}`
}

export function ChatAssistant() {
  const [open, setOpen] = useState(false)
  const [started, setStarted] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const fabRef = useRef<HTMLButtonElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages])

  function openPanel() {
    setOpen(true)
    if (!started) {
      setStarted(true)
      setMessages([{ role: 'assistant', text: GREETING }])
    }
  }

  function closePanel() {
    setOpen(false)
    fabRef.current?.focus()
  }

  function send(raw: string) {
    const text = raw.trim()
    if (!text) return
    const reply = answerChatAssistant(text)
    setMessages(prev => [
      ...prev,
      { role: 'user', text },
      { role: 'assistant', text: reply.text, whatsappText: reply.whatsappText, suggestions: reply.suggestions },
    ])
    setInput('')
  }

  function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      closePanel()
    }
  }

  const lastAssistant = [...messages].reverse().find(message => message.role === 'assistant')
  const suggestions = lastAssistant?.suggestions ?? (messages.length <= 1 ? [...QUICK_SUGGESTIONS] : [])

  return (
    <div className="fp-chat" dir="rtl">
      {open && (
        <div
          className="fp-chat-panel"
          role="dialog"
          aria-label="گفت‌وگو با دستیار فجر پارسا"
          onKeyDown={onPanelKeyDown}
        >
          <div className="fp-chat-header">
            <div>
              <strong>دستیار فجر پارسا</strong>
              <small>پاسخ از معلومات همین سایت</small>
            </div>
            <button type="button" className="fp-chat-close" aria-label="بستن گفت‌وگو" onClick={closePanel}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="fp-chat-messages" ref={listRef}>
            {messages.map((message, index) => (
              <div key={index} className={`fp-chat-msg fp-chat-msg-${message.role}`}>
                <p>
                  {message.text.split('\n').map((line, lineIndex, lines) => (
                    <span key={lineIndex}>
                      {line}
                      {lineIndex < lines.length - 1 && <br />}
                    </span>
                  ))}
                </p>
                {message.whatsappText && (
                  <a
                    className="fp-chat-whatsapp"
                    href={whatsappLink(message.whatsappText)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    ادامه در واتساپ دفتر
                  </a>
                )}
              </div>
            ))}
          </div>
          {suggestions.length > 0 && (
            <div className="fp-chat-chips">
              {suggestions.map(suggestion => (
                <button key={suggestion} type="button" className="fp-chat-chip" onClick={() => send(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          )}
          <form
            className="fp-chat-input-row"
            onSubmit={event => {
              event.preventDefault()
              send(input)
            }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={event => setInput(event.target.value)}
              aria-label="پیام خود را بنویسید"
              placeholder="پیام خود را بنویسید…"
            />
            <button type="submit" aria-label="ارسال پیام" disabled={!input.trim()}>
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
          <p className="fp-chat-note">قیمت قطعی و وعدهٔ صدور ویزا داده نمی‌شود؛ برای آن‌ها دفتر در واتساپ پاسخ می‌دهد.</p>
        </div>
      )}
      <button
        ref={fabRef}
        type="button"
        className="fp-chat-fab"
        aria-label="دستیار فجر پارسا"
        aria-expanded={open}
        onClick={() => (open ? closePanel() : openPanel())}
      >
        {open ? <X size={26} aria-hidden="true" /> : <MessageCircle size={26} aria-hidden="true" />}
      </button>
    </div>
  )
}
