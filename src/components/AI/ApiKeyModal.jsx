import React, { useState } from 'react';
import { useGemini } from '../../context/GeminiContext';

export default function ApiKeyModal({ isOpen, onClose }) {
    const { setApiKey } = useGemini();
    const [inputKey, setInputKey] = useState('');
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!inputKey.trim().startsWith('AIza')) {
            setError('Invalid API Key format. It should start with "AIza".');
            return;
        }
        setApiKey(inputKey.trim());
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="bg-surface p-6 rounded-2xl shadow-xl w-full max-w-md border border-border mx-4">
                <div className="text-center mb-6">
                    <span className="text-4xl mb-4 block">✨</span>
                    <h2 className="text-xl font-display font-bold text-textMain mb-2">Unlock AI Powers</h2>
                    <p className="text-sm text-textMuted">
                        Enter your Google Gemini API key to chat with your notes.
                        It's free and your key is stored locally on your device.
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="mb-4">
                        <input
                            type="password"
                            placeholder="Enter your Gemini API key"
                            value={inputKey}
                            onChange={(e) => {
                                setInputKey(e.target.value);
                                setError('');
                            }}
                            className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none text-textMain placeholder:text-textDim"
                            autoFocus
                        />
                        {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
                    </div>

                    <button
                        type="submit"
                        className="w-full py-3 bg-gradient-to-r from-blue-500 to-violet-600 text-white rounded-xl font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                    >
                        Save & Continue
                    </button>

                    <div className="mt-4 text-center">
                        <a
                            href="https://aistudio.google.com/app/apikey"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline"
                        >
                            Get a free API key here →
                        </a>
                    </div>
                </form>

                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-textMuted hover:text-textMain"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
        </div>
    );
}
