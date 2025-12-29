import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { useGemini } from '../../context/GeminiContext';
import { X, Bot, FileText, ArrowRight, ChevronDown } from 'lucide-react';
import 'katex/dist/katex.min.css';

// Free tier Gemini models (as of Dec 2024)
const MODELS = [
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', desc: 'Latest Fast Multimodal' },
    { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite', desc: 'Highest Free Quota' },
    { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', desc: 'Stable Multimodal' },
    { id: 'gemini-2.0-flash-lite', name: 'Gemini 2.0 Flash Lite', desc: 'Lightweight Tasks' },
];

export default function AIChatOverlay({ isOpen, onClose, currentImage, width = 450, onResize }) {
    const { service, isConfigured } = useGemini();
    const [messages, setMessages] = useState([
        { role: 'model', text: "Hello! I'm ready to help you study. I'll explain things simply with **bold** key terms!" }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [selectedModel, setSelectedModel] = useState(MODELS[0].id);
    const [showModelMenu, setShowModelMenu] = useState(false);

    // Track if we've analyzed the current page
    const [hasAnalyzed, setHasAnalyzed] = useState(false);

    const messagesEndRef = useRef(null);
    const menuRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowModelMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const startResizing = (mouseDownEvent) => {
        mouseDownEvent.preventDefault();
        const startX = mouseDownEvent.clientX;
        const startWidth = width;

        const onMouseMove = (mouseMoveEvent) => {
            const newWidth = startWidth + (startX - mouseMoveEvent.clientX);
            if (newWidth > 320 && newWidth < 800) {
                onResize && onResize(newWidth);
            }
        };

        const onMouseUp = () => {
            document.removeEventListener("mousemove", onMouseMove);
            document.removeEventListener("mouseup", onMouseUp);
        };

        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
    };

    const handleModelChange = (modelId) => {
        if (service) {
            service.setModel(modelId);
        }
        setSelectedModel(modelId);
        setShowModelMenu(false);
    };

    const handleSend = async (e, overridePrompt = null) => {
        if (e) e.preventDefault();
        const textToSend = overridePrompt || input;

        if (!textToSend.trim() || isLoading || !service) return;

        const userMsg = { role: 'user', text: textToSend };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);

        try {
            console.log("Sending to Gemini...", { model: selectedModel });
            const history = messages.slice(1);

            // Construct prompt with system instructions for markdown/LaTeX
            const systemPrompt = `You are a helpful study assistant. IMPORTANT: Always format your responses using proper Markdown:
- Use **bold** for key terms and concepts
- Use *italics* for emphasis
- Use ## headings to organize sections
- Use bullet points and numbered lists
- Use \`code\` for technical terms
- Use LaTeX math notation: $inline$ or $$block$$ for equations (e.g., $E = mc^2$)
- Use code blocks with language tags for code examples

Keep explanations clear and well-structured.`;
            const finalPrompt = `${systemPrompt}\n\nUser Question: ${textToSend}`;

            const responseText = await service.generateResponse(finalPrompt, currentImage, history);
            setMessages(prev => [...prev, { role: 'model', text: responseText }]);
        } catch (error) {
            console.error("Chat Error:", error);
            let errorMsg = "Sorry, I encountered an error.";
            if (error.message.includes('429')) errorMsg = "Quota exceeded. Try switching to a 'Lite' model or wait a moment.";
            else if (error.message.includes('404')) errorMsg = "Model not found. Try selecting a different model.";
            else errorMsg = `Error: ${error.message}`;

            setMessages(prev => [...prev, { role: 'model', text: errorMsg }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAskContext = (e) => {
        handleSend(e, "Analyze this page/image and help me study it.");
        setHasAnalyzed(true);
    };

    if (!isOpen) return null;

    return (
        <div style={{ width: width, minWidth: '320px' }} className="relative border-l border-[#333] bg-[#09090b] flex flex-col transition-width duration-75 h-full font-sans shadow-2xl">

            {/* Drag Handle */}
            <div
                className="absolute left-0 top-0 bottom-0 w-1 bg-transparent hover:bg-white/10 cursor-ew-resize z-50 transition-colors"
                onMouseDown={startResizing}
            />

            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 bg-[#09090b]">
                <div className="relative" ref={menuRef}>
                    <button
                        onClick={() => setShowModelMenu(!showModelMenu)}
                        className="flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 rounded-md transition-colors group"
                    >
                        <span className="font-medium text-gray-200 text-xs tracking-wide">{MODELS.find(m => m.id === selectedModel)?.name}</span>
                        <ChevronDown className="w-3 h-3 text-gray-500 group-hover:text-white transition-colors" />
                    </button>

                    {showModelMenu && (
                        <div className="absolute top-full left-0 mt-2 w-64 bg-[#18181b] border border-white/10 rounded-lg shadow-2xl overflow-hidden z-[100]">
                            {MODELS.map(model => (
                                <button
                                    key={model.id}
                                    onClick={() => handleModelChange(model.id)}
                                    className={`w-full text-left px-4 py-3 flex flex-col hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 ${selectedModel === model.id ? 'bg-white/5' : ''}`}
                                >
                                    <span className={`text-sm font-medium ${selectedModel === model.id ? 'text-white' : 'text-gray-300'}`}>{model.name}</span>
                                    <span className="text-[10px] text-gray-500">{model.desc}</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-md text-gray-500 hover:text-white transition-colors">
                    <X className="w-4 h-4" />
                </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#09090b]">
                {messages.map((msg, idx) => (
                    <div key={idx} className={`py-6 px-6 ${msg.role === 'model' ? 'bg-[#09090b]' : 'bg-[#09090b]'}`}>
                        <div className="flex gap-4 max-w-full mx-auto">
                            {/* Avatar */}
                            {msg.role === 'user' ? (
                                <div className="w-7 h-7 bg-white/10 rounded-sm flex items-center justify-center shrink-0">
                                    <span className="text-xs text-gray-300 font-medium">U</span>
                                </div>
                            ) : (
                                <div className="w-7 h-7 bg-transparent flex items-center justify-center shrink-0">
                                    <Bot className="w-5 h-5 text-white" />
                                </div>
                            )}

                            {/* Content */}
                            <div className="flex-1 min-w-0 overflow-hidden text-gray-300 text-[14px] leading-7 font-light">
                                {msg.role === 'user' ? (
                                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                                ) : (
                                    <div className="markdown-body prose prose-invert prose-sm max-w-none prose-p:my-2 prose-pre:bg-[#18181b] prose-pre:p-3 prose-pre:rounded-md prose-code:text-gray-200 overflow-x-auto [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_code]:break-words [&_p]:break-words [&_li]:break-words [&_table]:block [&_table]:overflow-x-auto">
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm, remarkMath]}
                                            rehypePlugins={[rehypeKatex]}
                                        >
                                            {msg.text}
                                        </ReactMarkdown>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}

                {isLoading && (
                    <div className="py-6 px-6 bg-[#09090b]">
                        <div className="flex gap-4">
                            <div className="w-7 h-7 flex items-center justify-center shrink-0">
                                <Bot className="w-5 h-5 text-white animate-pulse" />
                            </div>
                            <div className="flex items-center gap-1 pt-2">
                                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce"></span>
                                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-[#09090b] border-t border-white/5 relative">
                {currentImage && !hasAnalyzed && (
                    <div className="flex items-center gap-2 mb-3 animate-fade-in-up">
                        <button
                            onClick={handleAskContext}
                            className="flex items-center gap-2 px-3 py-1.5 bg-[#18181b] hover:bg-[#27272a] border border-white/10 rounded-full text-xs text-gray-400 hover:text-white transition-all shadow-sm"
                        >
                            <FileText className="w-3 h-3" />
                            Ask AI from this page
                        </button>
                    </div>
                )}
                <form onSubmit={(e) => handleSend(e)} className="relative flex flex-col bg-[#18181b] border border-white/10 rounded-xl overflow-hidden focus-within:border-gray-600 transition-colors shadow-sm">
                    <div className="flex items-end">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Message Gemini..."
                            className="flex-1 pl-4 pr-12 py-3.5 bg-transparent outline-none text-white text-[14px] placeholder:text-gray-600 font-light"
                            disabled={isLoading}
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className={`absolute right-2 bottom-2 p-1.5 rounded-lg transition-colors ${!input.trim() ? 'bg-transparent text-gray-600' : 'bg-white text-black'}`}
                        >
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </div>
                </form>
                <div className="text-center mt-3">
                    <p className="text-[10px] text-gray-600">
                        AI can make mistakes. Check important info.
                    </p>
                </div>
            </div>
        </div>
    );
}
