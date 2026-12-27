import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, MicOff } from 'lucide-react';

export type SpeechLang = 'en-IN' | 'hi-IN' | 'mr-IN';

export const SPEECH_LANG_OPTIONS: ReadonlyArray<{ code: SpeechLang; label: string }> = [
  { code: 'en-IN', label: 'EN' },
  { code: 'hi-IN', label: 'हिं' },
  { code: 'mr-IN', label: 'मरा' },
];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function cleanVoiceTranscript(raw: string): string {
  return raw
    .trim()
    .replace(/[.,?!।]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapSpeechError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission denied. Please allow microphone access in your browser settings.';
    case 'no-speech':
      return 'No speech detected. Tap the microphone and try speaking again.';
    case 'audio-capture':
      return 'No microphone was found on this device.';
    case 'network':
      return 'Voice recognition needs an active internet connection.';
    case 'aborted':
      return '';
    default:
      return 'Could not capture voice input. Please try again or type your search.';
  }
}

export interface VoiceSearchState {
  isSupported: boolean;
  isListening: boolean;
  lang: SpeechLang;
  setLang: (lang: SpeechLang) => void;
  error: string | null;
  clearError: () => void;
  toggleListening: () => void;
  stopListening: () => void;
}

export function useVoiceSearch(options: {
  onTranscript: (text: string, isFinal: boolean) => void;
  defaultLang?: SpeechLang;
}): VoiceSearchState {
  const { onTranscript, defaultLang = 'en-IN' } = options;
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isListening, setIsListening] = useState(false);
  const [lang, setLang] = useState<SpeechLang>(defaultLang);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // Ignore stop calls when already ended
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) {
        rec.onstart = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          rec.abort();
        } catch {
          // Ignore abort errors during unmount
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const toggleListening = useCallback(() => {
    setError(null);

    if (isListening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Voice search is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = lang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript || '';
          if (result.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }
        const combined = cleanVoiceTranscript(finalText || interim);
        if (combined) {
          onTranscriptRef.current(combined, Boolean(finalText));
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const message = mapSpeechError(event.error);
        if (message) {
          setError(message);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setError('Could not start voice search. Please check microphone permissions and try again.');
    }
  }, [isListening, lang, stopListening]);

  const handleSetLang = useCallback(
    (nextLang: SpeechLang) => {
      setLang(nextLang);
      if (isListening) {
        stopListening();
      }
    },
    [isListening, stopListening]
  );

  return {
    isSupported,
    isListening,
    lang,
    setLang: handleSetLang,
    error,
    clearError: () => setError(null),
    toggleListening,
    stopListening,
  };
}

interface VoiceSearchButtonProps {
  isListening: boolean;
  isSupported: boolean;
  onClick: () => void;
  className?: string;
}

export const VoiceSearchButton: React.FC<VoiceSearchButtonProps> = ({
  isListening,
  isSupported,
  onClick,
  className = '',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isListening ? 'Stop voice search' : 'Search by voice'}
      aria-pressed={isListening}
      title={
        !isSupported
          ? 'Voice search not supported in this browser'
          : isListening
          ? 'Listening… click to stop'
          : 'Search by voice'
      }
      className={`p-1.5 rounded-lg transition-all flex items-center justify-center focus:outline-hidden focus:ring-2 focus:ring-[#7561A8]/40 ${
        isListening
          ? 'bg-red-500 text-white shadow-sm shadow-red-500/30 animate-pulse'
          : isSupported
          ? 'text-[#7561A8] hover:bg-[#7561A8]/10 hover:text-[#51416F]'
          : 'text-[#8B8D98]/60 hover:bg-gray-200/70'
      } ${className}`}
    >
      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
    </button>
  );
};
