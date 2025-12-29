import React, { createContext, useContext, useState, useEffect } from 'react';
import { GeminiService } from '../services/geminiService';

const GeminiContext = createContext(null);

export const useGemini = () => useContext(GeminiContext);

export const GeminiProvider = ({ children }) => {
    const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
    const [service, setService] = useState(null);
    const [isConfigured, setIsConfigured] = useState(!!apiKey);

    useEffect(() => {
        if (apiKey) {
            localStorage.setItem('gemini_api_key', apiKey);
            try {
                const srv = new GeminiService(apiKey);
                setService(srv);
                setIsConfigured(true);
            } catch (e) {
                console.error("Failed to init Gemini service:", e);
                setIsConfigured(false);
            }
        } else {
            localStorage.removeItem('gemini_api_key');
            setService(null);
            setIsConfigured(false);
        }
    }, [apiKey]);

    const value = {
        apiKey,
        setApiKey,
        isConfigured,
        service
    };

    return (
        <GeminiContext.Provider value={value}>
            {children}
        </GeminiContext.Provider>
    );
};
