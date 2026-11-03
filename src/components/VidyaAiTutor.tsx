import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Sparkles,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  RefreshCw,
  BookOpen,
  Languages,
  HelpCircle,
  Award,
  CheckCircle2,
  Play,
  Square
} from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: string[];
  timestamp: string;
}

export const VidyaAiTutor: React.FC = () => {
  const { user } = useAuth();
  const studentId = user?.studentId;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Hello! I am your VIDYA AI Tutor. Select your preferred language (English, Telugu, or Hindi), choose a learning mode, and ask me any academic question or request a step-by-step concept explanation.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [language, setLanguage] = useState<string>('en');
  const [mode, setMode] = useState<string>('explain');
  const [loading, setLoading] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [speechActiveId, setSpeechActiveId] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Speech Recognition (Voice Input)
  const handleToggleVoice = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Please use text input or Chrome/Edge.');
      return;
    }

    if (isRecording) {
      setIsRecording(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsRecording(true);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputMessage(transcript);
      setIsRecording(false);
    };

    recognition.onerror = () => {
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    try {
      recognition.start();
    } catch {
      setIsRecording(false);
    }
  };

  // Text-to-Speech (Spoken Responses)
  const handleSpeak = (text: string, index: number) => {
    if (!('speechSynthesis' in window)) {
      alert('Text-to-speech is not supported in this browser.');
      return;
    }

    if (speechActiveId === index) {
      window.speechSynthesis.cancel();
      setSpeechActiveId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';

    utterance.onend = () => {
      setSpeechActiveId(null);
    };

    utterance.onerror = () => {
      setSpeechActiveId(null);
    };

    setSpeechActiveId(index);
    window.speechSynthesis.speak(utterance);
  };

  const handleSendMessage = async (customPrompt?: string) => {
    const textToSend = customPrompt || inputMessage;
    if (!textToSend.trim()) return;

    const userMsg: ChatMessage = {
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customPrompt) setInputMessage('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          language,
          mode,
          studentId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        const botMsg: ChatMessage = {
          role: 'assistant',
          content: data.reply,
          sources: data.sources || [],
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, botMsg]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: 'I encountered an error connecting to the AI Tutor service. Please try again.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Network error communicating with AI Tutor.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const suggestedPrompts = [
    'Explain Recursion in Python',
    'What is Normalization in DBMS?',
    'Explain Overfitting in Machine Learning',
    'Give me practice questions for Data Structures',
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-violet-600" />
            <span>VIDYA Interactive AI Tutor &amp; Voice Learning</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Personalized concept explanations, step-by-step teaching, and multilingual support (English, Telugu, Hindi).
          </p>
        </div>

        {/* Language & Mode Selectors */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
            <Languages className="w-4 h-4 text-violet-600" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="text-xs font-bold text-slate-800 outline-none bg-transparent cursor-pointer"
            >
              <option value="en">English</option>
              <option value="te">Telugu (తెలుగు)</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
            <BookOpen className="w-4 h-4 text-violet-600" />
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="text-xs font-bold text-slate-800 outline-none bg-transparent cursor-pointer"
            >
              <option value="explain">Explain Topic</option>
              <option value="step_by_step">Teach Step-by-Step</option>
              <option value="example">Give Example / Analogy</option>
              <option value="test">Test Understanding</option>
              <option value="practice">Practice Questions</option>
              <option value="summarize">Summarize Topic</option>
            </select>
          </div>
        </div>
      </div>

      {/* Chat Container */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm flex flex-col h-[600px] overflow-hidden">
        {/* Messages list */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-slate-50/50">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-2xl rounded-3xl px-5 py-3.5 text-xs sm:text-sm shadow-xs space-y-2 ${
                  m.role === 'user'
                    ? 'bg-violet-600 text-white rounded-br-xs font-medium'
                    : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-xs font-serif leading-relaxed'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>

                {m.sources && m.sources.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[10px] text-violet-700 font-sans font-semibold">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Sources: {m.sources.join(', ')}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 text-[10px] opacity-70 font-sans">
                  <span>{m.timestamp}</span>
                  {m.role === 'assistant' && (
                    <button
                      onClick={() => handleSpeak(m.content, idx)}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer transition-colors"
                      title="Read aloud"
                    >
                      {speechActiveId === idx ? <Square className="w-3 h-3 text-rose-600" /> : <Volume2 className="w-3 h-3 text-violet-600" />}
                      <span>{speechActiveId === idx ? 'Stop' : 'Listen'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="bg-white border border-slate-200 rounded-3xl px-5 py-3.5 shadow-xs flex items-center gap-2 text-xs text-slate-500 font-sans">
                <RefreshCw className="w-4 h-4 text-violet-600 animate-spin" />
                <span>AI Tutor is thinking and reviewing RAG syllabus sources...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Prompts Bar */}
        <div className="px-4 py-2 bg-slate-100/80 border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider shrink-0">Try Asking:</span>
          {suggestedPrompts.map((prompt, pIdx) => (
            <button
              key={pIdx}
              onClick={() => handleSendMessage(prompt)}
              className="px-3 py-1 rounded-xl bg-white hover:bg-violet-50 text-slate-700 hover:text-violet-700 text-xs font-medium border border-slate-200 shrink-0 transition-all cursor-pointer shadow-2xs"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleVoice}
            className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-center ${
              isRecording
                ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
            title={isRecording ? 'Listening... Click to stop' : 'Click to speak your question'}
          >
            {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-violet-600" />}
          </button>

          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder={isRecording ? 'Listening to your voice...' : 'Ask your AI Tutor a question or request practice problems...'}
            className="flex-1 px-4 py-3 rounded-2xl border border-slate-200 text-xs sm:text-sm focus:ring-2 focus:ring-violet-500 outline-none bg-slate-50/50"
          />

          <button
            onClick={() => handleSendMessage()}
            disabled={loading || !inputMessage.trim()}
            className="px-5 py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </div>
      </div>
    </div>
  );
};
