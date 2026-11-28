import React, { useCallback, useState } from 'react';
import { Bot, X } from 'lucide-react';
import JendelaChatbot from './JendelaChatbot';

export const TombolChatbotMelayang = () => {
  const [terbuka, setTerbuka] = useState(false);
  const tutupJendela = useCallback(() => setTerbuka(false), []);

  return (
    <>
      {terbuka && <JendelaChatbot onTutup={tutupJendela} />}

      <aside aria-label="Chatbot Asisten" className="fixed bottom-6 right-6 z-40 group">
        <button
          type="button"
          onClick={() => setTerbuka((sebelumnya) => !sebelumnya)}
          aria-expanded={terbuka}
          aria-haspopup="dialog"
          className="flex items-center bg-marun hover:bg-marun/90 text-permukaan p-3.5 group-hover:px-4 rounded-full shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-300 border-2 border-permukaan focus:outline-none focus:ring-4 focus:ring-kuning-mas/40"
        >
          {terbuka ? (
            <X className="w-6 h-6 shrink-0" />
          ) : (
            <Bot className="w-6 h-6 text-kuning-mas shrink-0" />
          )}
          <span className="font-semibold text-sm max-w-0 overflow-hidden opacity-0 group-hover:max-w-[180px] group-hover:opacity-100 group-hover:ml-2.5 whitespace-nowrap transition-all duration-300">
            {terbuka ? 'Tutup Chatbot' : 'Tanya Chatbot'}
          </span>
        </button>
      </aside>
    </>
  );
};

export default TombolChatbotMelayang;
