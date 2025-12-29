import React, { useState, useEffect, useRef } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { Reorder, motion, AnimatePresence } from 'framer-motion';
import { generatePDF, downloadSingleFile } from '../lib/pdfGenerator';
import { getTelegramUrl } from '../lib/telegram';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

// Modern Card Image with blur-up loading
const NoteImage = ({ src, alt, className, onClick, style, loading = "lazy" }) => {
    const [imgUrl, setImgUrl] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(false);

    const resolveUrl = async () => {
        setIsLoading(true);
        setError(false);
        try {
            if (src?.startsWith('tg::')) {
                const url = await getTelegramUrl(src.split('tg::')[1]);
                if (!url) throw new Error("Failed");
                setImgUrl(url);
            } else {
                setImgUrl(src);
            }
        } catch {
            setError(true);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => { resolveUrl(); }, [src]);

    if (isLoading) return (
        <div className={`flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 ${className}`} style={style}>
            <div className="w-5 h-5 border-2 border-gray-300/50 border-t-gray-400 rounded-full animate-spin" />
        </div>
    );

    if (error) return (
        <div className={`flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 text-gray-400 cursor-pointer hover:text-orange-500 transition-colors ${className}`} style={style} onClick={(e) => { e.stopPropagation(); resolveUrl(); }}>
            <span className="text-xs font-semibold">Retry</span>
        </div>
    );

    return <img src={imgUrl} alt={alt} className={className} style={style} onClick={() => onClick?.(imgUrl)} loading={loading} draggable={false} />;
};

// Modern PDF Thumbnail
const PdfThumbnail = ({ src, className }) => {
    const [thumbnailUrl, setThumbnailUrl] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const loadThumbnail = async () => {
            try {
                setLoading(true);
                let url = src;
                if (src?.startsWith('tg::')) {
                    url = await getTelegramUrl(src.split('tg::')[1]);
                }
                if (!url) throw new Error('No URL');

                const cacheKey = `pdf_thumb_${src}`;
                const cached = sessionStorage.getItem(cacheKey);
                if (cached) {
                    if (!cancelled) { setThumbnailUrl(cached); setLoading(false); }
                    return;
                }

                const loadingTask = pdfjs.getDocument(url);
                const pdf = await loadingTask.promise;
                const page = await pdf.getPage(1);
                const viewport = page.getViewport({ scale: 0.6 });
                const canvas = document.createElement('canvas');
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
                const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                try { sessionStorage.setItem(cacheKey, dataUrl); } catch (e) { }
                if (!cancelled) setThumbnailUrl(dataUrl);
            } catch (err) {
                if (!cancelled) setError(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        loadThumbnail();
        return () => { cancelled = true; };
    }, [src]);

    if (loading) {
        return (
            <div className={`flex items-center justify-center bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50 ${className}`}>
                <div className="w-5 h-5 border-2 border-orange-300/40 border-t-orange-400 rounded-full animate-spin" />
            </div>
        );
    }

    if (error || !thumbnailUrl) {
        return (
            <div className={`flex flex-col items-center justify-center bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50 ${className}`}>
                <svg className="w-10 h-10 text-orange-300" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" />
                </svg>
                <span className="mt-1 text-[10px] font-bold text-orange-400 uppercase">PDF</span>
            </div>
        );
    }

    return <img src={thumbnailUrl} alt="PDF" className={`${className} object-cover`} draggable={false} />;
};

const PdfViewer = ({ src, zoom = 1, currentPage, setCurrentPage, setNumPages }) => {
    const [pdfData, setPdfData] = useState(null);

    useEffect(() => {
        const loadPdf = async () => {
            if (!src) return;
            try {
                let url = src;
                if (src.startsWith('tg::')) url = await getTelegramUrl(src.split('tg::')[1]);
                if (!url) return;
                const response = await fetch(url);
                if (!response.ok) return;
                setPdfData(URL.createObjectURL(await response.blob()));
            } catch (err) { console.error(err); }
        };
        loadPdf();
        return () => { if (pdfData?.startsWith('blob:')) URL.revokeObjectURL(pdfData); };
    }, [src]);

    return (
        <Document
            file={pdfData}
            onLoadSuccess={({ numPages }) => setNumPages(numPages)}
            loading={<div className="flex items-center justify-center h-96"><div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" /></div>}
            error={<div className="flex items-center justify-center h-96 text-red-400">Failed to load</div>}
            className="flex justify-center"
        >
            <Page pageNumber={currentPage} scale={zoom} renderTextLayer={true} renderAnnotationLayer={false} className="bg-white" loading="" />
        </Document>
    );
};

const DownloadIcon = () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>;

import AIChatOverlay from './AI/AIChatOverlay';
import ApiKeyModal from './AI/ApiKeyModal';
import { useGemini } from '../context/GeminiContext';
import { Sparkles } from 'lucide-react';

export default function NoteGallery({ notes, className, selectionMode, selectedIds, onToggleSelection, onDelete, onReorder }) {
    const { isConfigured } = useGemini();
    const [selectedIndex, setSelectedIndex] = useState(null);
    const [generatingPdf, setGeneratingPdf] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);
    const [zoom, setZoom] = useState(1);
    const [pdfCurrentPage, setPdfCurrentPage] = useState(1);
    const [pdfNumPages, setPdfNumPages] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(true);

    // AI State
    const [showAiChat, setShowAiChat] = useState(false);
    const [showKeyModal, setShowKeyModal] = useState(false);
    const [currentChatImage, setCurrentChatImage] = useState(null);
    const [chatWidth, setChatWidth] = useState(450);

    const pageInputRef = useRef(null);

    const selectedNote = selectedIndex !== null ? notes[selectedIndex] : null;
    const isPdf = selectedNote?.file_type === 'pdf';

    useEffect(() => {
        if (selectedIndex !== null) {
            setZoom(1);
            setPdfCurrentPage(1);
            setPdfNumPages(null);
            setShowAiChat(false); // Reset chat on new image
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => { document.body.style.overflow = 'unset'; }
    }, [selectedIndex]);

    // ... key handling ...

    const captureCurrentImage = async () => {
        if (!selectedNote) return null;
        try {
            // For now, simpler fetch of the original image
            // In future, could render specific PDF page to canvas
            const response = await fetch(selectedNote.image_url);
            const blob = await response.blob();
            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.readAsDataURL(blob);
            });
        } catch (e) {
            console.error("Failed to capture image", e);
            return null;
        }
    };

    const handleAskAI = async () => {
        if (!isConfigured) {
            setShowKeyModal(true);
            return;
        }

        // If image note, capture it. If PDF, we might need a different strategy or just chat without image for now
        // For V1 let's try to capture the underlying image resource
        const imgData = await captureCurrentImage();
        setCurrentChatImage(imgData);
        setShowAiChat(!showAiChat);
    };

    // ... rest of imports/handlers ...

    // RENDER:
    // ... inside fullscreen overlay ...
    // Add button to toolbar:
    /*
        <button 
            onClick={handleAskAI}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                showAiChat 
                ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg shadow-purple-500/20' 
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
        >
            <Sparkles className="w-4 h-4" />
            <span className="hidden sm:inline">Ask AI</span>
        </button>
    */

    // ... render overlay components ...
    /*
        <AIChatOverlay 
            isOpen={showAiChat} 
            onClose={() => setShowAiChat(false)} 
            currentImage={currentChatImage}
        />
        <ApiKeyModal 
            isOpen={showKeyModal} 
            onClose={() => setShowKeyModal(false)} 
        />
    */


    useEffect(() => {
        const handleKey = (e) => {
            if (selectedIndex === null) return;
            if (document.activeElement?.tagName === 'INPUT') return;
            if (e.key === 'Escape') { setSelectedIndex(null); return; }
            if (e.key === '+' || e.key === '=') { setZoom(z => Math.min(z + 0.1, 4)); return; }
            if (e.key === '-') { setZoom(z => Math.max(z - 0.1, 0.2)); return; }

            if (isPdf && pdfNumPages) {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    if (pdfCurrentPage < pdfNumPages) setPdfCurrentPage(p => p + 1);
                    else if (selectedIndex < notes.length - 1) setSelectedIndex(i => i + 1);
                }
                if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    if (pdfCurrentPage > 1) setPdfCurrentPage(p => p - 1);
                    else if (selectedIndex > 0) setSelectedIndex(i => i - 1);
                }
            } else {
                if (e.key === 'ArrowRight') setSelectedIndex(i => Math.min(i + 1, notes.length - 1));
                if (e.key === 'ArrowLeft') setSelectedIndex(i => Math.max(i - 1, 0));
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [selectedIndex, notes.length, isPdf, pdfCurrentPage, pdfNumPages]);

    const handleDownloadPDF = async () => {
        setGeneratingPdf(true);
        try {
            await generatePDF(notes, className || 'notes');
        } catch (err) {
            alert('Failed: ' + err.message);
        } finally {
            setGeneratingPdf(false);
        }
    };

    const handleSingleDownload = async (e, note, index) => {
        e.stopPropagation();
        setDownloadingId(note.id);
        try {
            await downloadSingleFile(note, note.file_name || `file_${index + 1}`);
        } finally {
            setDownloadingId(null);
        }
    };

    const changePage = (newPage) => {
        if (newPage >= 1 && newPage <= (pdfNumPages || 1)) setPdfCurrentPage(newPage);
    };

    const handlePageSubmit = (e) => {
        e.preventDefault();
        const p = parseInt(pageInputRef.current?.value);
        if (p) changePage(p);
    };

    useEffect(() => {
        if (pageInputRef.current) pageInputRef.current.value = pdfCurrentPage;
    }, [pdfCurrentPage]);

    const handleClick = (index, noteId) => {
        if (selectionMode && onToggleSelection) onToggleSelection(noteId);
        else setSelectedIndex(index);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <p className="text-gray-400 text-sm font-medium">{notes.length} items</p>
                <button
                    onClick={handleDownloadPDF}
                    disabled={generatingPdf || !notes.length}
                    className="px-5 py-2.5 text-sm font-semibold bg-gray-900 text-white rounded-xl hover:bg-gray-800 disabled:opacity-50 transition-all flex items-center gap-2"
                >
                    <DownloadIcon />
                    {generatingPdf ? 'Generating...' : 'Download All as PDF'}
                </button>
            </div>

            {/* Gallery Grid */}
            <Reorder.Group
                axis="x"
                values={notes}
                onReorder={onReorder || (() => { })}
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5"
                as="ul"
                style={{ listStyle: 'none', padding: 0, margin: 0 }}
            >
                {notes.map((note, index) => {
                    const isSelected = selectedIds?.has(note.id);
                    const canDrag = !!onReorder;
                    const isDownloading = downloadingId === note.id;

                    return (
                        <Reorder.Item
                            key={note.id}
                            value={note}
                            as="li"
                            dragListener={canDrag}
                            whileHover={{ y: -6, scale: 1.02 }}
                            whileDrag={{ scale: 1.05, zIndex: 50 }}
                            className="group"
                            onClick={() => handleClick(index, note.id)}
                            style={{ cursor: canDrag ? 'grab' : 'pointer', listStyle: 'none' }}
                        >
                            {/* Card */}
                            <div
                                className={`relative aspect-[3/4] rounded-2xl overflow-hidden transition-all duration-300 ${selectionMode && isSelected
                                    ? 'ring-[3px] ring-emerald-500 ring-offset-2 ring-offset-[#faf9f7]'
                                    : ''
                                    }`}
                                style={{
                                    boxShadow: selectionMode && isSelected
                                        ? '0 8px 30px -8px rgba(16, 185, 129, 0.4)'
                                        : '0 2px 8px -2px rgba(0,0,0,0.06), 0 4px 12px -4px rgba(0,0,0,0.05)'
                                }}
                            >
                                {/* Image */}
                                <div className="absolute inset-0 bg-gradient-to-br from-stone-50 to-stone-100">
                                    {note.file_type === 'pdf'
                                        ? <PdfThumbnail src={note.image_url} className="w-full h-full" />
                                        : <NoteImage src={note.image_url} className="w-full h-full object-cover" />
                                    }
                                </div>

                                {/* Hover Overlay */}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

                                {/* Bottom Action Bar - visible on hover */}
                                <div className="absolute inset-x-0 bottom-0 p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-200">
                                    <div className="flex items-center justify-between">
                                        <span className="text-white/90 text-xs font-semibold bg-black/30 px-2 py-0.5 rounded-md backdrop-blur-sm">#{index + 1}</span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                onClick={(e) => handleSingleDownload(e, note, index)}
                                                disabled={isDownloading}
                                                className="p-1.5 bg-white/25 backdrop-blur-sm text-white rounded-lg hover:bg-white/40 transition-all disabled:opacity-50"
                                            >
                                                {isDownloading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <DownloadIcon />}
                                            </button>
                                            {onDelete && !selectionMode && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); if (window.confirm('Delete?')) onDelete(note.id); }}
                                                    className="p-1.5 bg-white/25 backdrop-blur-sm text-white rounded-lg hover:bg-red-500/70 transition-all"
                                                >
                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* PDF Badge */}
                                {note.file_type === 'pdf' && (
                                    <div className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-gradient-to-r from-red-500 to-orange-500 text-white text-[10px] font-bold uppercase rounded-md shadow-sm">
                                        PDF
                                    </div>
                                )}

                                {/* Drag Handle - moved to right side */}
                                {canDrag && (
                                    <div className="absolute top-2.5 right-2.5 p-1.5 bg-black/50 backdrop-blur-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity z-10">
                                        <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" /></svg>
                                    </div>
                                )}

                                {/* Selection checkbox */}
                                {selectionMode && (
                                    <div className="absolute top-3 right-3 z-10">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-200 ${isSelected
                                            ? 'bg-emerald-500 shadow-lg shadow-emerald-500/40'
                                            : 'bg-white/95 border-2 border-stone-200'
                                            }`}>
                                            {isSelected && <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Reorder.Item>
                    );
                })}
            </Reorder.Group>

            {/* FULLSCREEN VIEWER */}
            <AnimatePresence>
                {selectedIndex !== null && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] bg-black flex flex-col"
                    >
                        {/* Header */}
                        <div className="h-14 bg-[#111] border-b border-white/10 flex items-center justify-between px-4 z-50 flex-shrink-0">
                            <div className="flex items-center gap-3">
                                <button onClick={() => setSidebarOpen(!sidebarOpen)} className={`p-2 rounded-lg transition-colors ${sidebarOpen ? 'bg-white/10 text-white' : 'text-white/60 hover:text-white hover:bg-white/5'}`}>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                                </button>
                                <div>
                                    <p className="text-white text-sm font-medium">{isPdf ? 'PDF Document' : `Image ${selectedIndex + 1}`}</p>
                                    <p className="text-white/40 text-xs truncate max-w-[150px]">{notes[selectedIndex].file_name || `File ${selectedIndex + 1}`}</p>
                                </div>
                            </div>

                            {isPdf && (
                                <div className="flex items-center gap-1 bg-white/10 rounded-lg px-2 py-1">
                                    <button onClick={() => changePage(pdfCurrentPage - 1)} disabled={pdfCurrentPage <= 1} className="p-1 text-white/60 hover:text-white disabled:opacity-30">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                                    </button>
                                    <form onSubmit={handlePageSubmit} className="flex items-center gap-1">
                                        <input ref={pageInputRef} type="number" defaultValue={pdfCurrentPage} className="w-8 bg-transparent text-center text-sm text-white focus:outline-none" min="1" max={pdfNumPages} onClick={e => e.stopPropagation()} />
                                        <span className="text-white/40 text-sm">/</span>
                                        <span className="text-white/60 text-sm">{pdfNumPages || '-'}</span>
                                    </form>
                                    <button onClick={() => changePage(pdfCurrentPage + 1)} disabled={pdfCurrentPage >= pdfNumPages} className="p-1 text-white/60 hover:text-white disabled:opacity-30">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                                    </button>
                                </div>
                            )}

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={handleAskAI}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${showAiChat
                                        ? 'bg-white text-black'
                                        : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
                                        }`}
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                    <span className="hidden sm:inline">Ask AI</span>
                                </button>
                                <button onClick={(e) => handleSingleDownload(e, notes[selectedIndex], selectedIndex)} className="flex items-center gap-2 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-medium transition-colors">
                                    <DownloadIcon />
                                    <span className="hidden sm:inline">Download</span>
                                </button>
                                <div className="flex items-center bg-white/10 rounded-lg overflow-hidden">
                                    <button onClick={() => setZoom(z => Math.max(z - 0.2, 0.3))} className="p-2 text-white/60 hover:text-white hover:bg-white/10">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" /></svg>
                                    </button>
                                    <span className="px-2 text-white/80 text-xs font-mono min-w-[3rem] text-center">{Math.round(zoom * 100)}%</span>
                                    <button onClick={() => setZoom(z => Math.min(z + 0.2, 4))} className="p-2 text-white/60 hover:text-white hover:bg-white/10">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                                    </button>
                                </div>
                                <button onClick={() => setSelectedIndex(null)} className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 flex overflow-hidden relative">
                            <ApiKeyModal
                                isOpen={showKeyModal}
                                onClose={() => setShowKeyModal(false)}
                            />

                            <motion.div
                                initial={false}
                                animate={{ width: sidebarOpen ? 220 : 0, opacity: sidebarOpen ? 1 : 0 }}
                                className="bg-[#0a0a0a] border-r border-white/10 flex-shrink-0 overflow-hidden"
                            >
                                <div className="w-[220px] h-full flex flex-col">
                                    <div className="px-3 py-2 border-b border-white/5">
                                        <p className="text-white/40 text-xs font-medium uppercase">Files ({notes.length})</p>
                                    </div>
                                    <div className="flex-1 overflow-y-auto py-1">
                                        {notes.map((note, idx) => (
                                            <button
                                                key={idx}
                                                onClick={() => setSelectedIndex(idx)}
                                                className={`w-full flex items-center gap-2 px-3 py-2 transition-colors ${idx === selectedIndex ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
                                            >
                                                <div className="w-8 h-10 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                                    {note.file_type === 'pdf' ? (
                                                        <svg className="w-4 h-4 text-red-400" fill="currentColor" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" /></svg>
                                                    ) : (
                                                        <NoteImage src={note.image_url} className="w-full h-full object-cover" />
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0 text-left">
                                                    <p className="text-xs truncate">{note.file_name || `File ${idx + 1}`}</p>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </motion.div>

                            <div
                                className="flex-1 min-w-0 overflow-auto bg-black relative transition-all duration-300"
                                onClick={(e) => { if (e.target === e.currentTarget) setSelectedIndex(null); }}
                            >
                                {!isPdf && selectedIndex > 0 && (
                                    <button onClick={() => setSelectedIndex(i => i - 1)} className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 text-white rounded-full z-10 backdrop-blur-sm transition-colors">
                                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                                    </button>
                                )}
                                {!isPdf && selectedIndex < notes.length - 1 && (
                                    <button onClick={() => setSelectedIndex(i => i + 1)} className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 text-white rounded-full z-10 backdrop-blur-sm transition-colors">
                                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                                    </button>
                                )}

                                <div className="inline-block min-h-full min-w-full flex items-center justify-center p-8">
                                    {isPdf ? (
                                        <PdfViewer src={selectedNote.image_url} zoom={zoom} currentPage={pdfCurrentPage} setCurrentPage={setPdfCurrentPage} setNumPages={setPdfNumPages} />
                                    ) : (
                                        <NoteImage
                                            src={selectedNote.image_url}
                                            className="transition-all duration-200 ease-out max-w-none"
                                            style={{
                                                width: `${zoom * 100}%`,
                                                minWidth: zoom > 1 ? `${zoom * 100}%` : 'auto',
                                                height: 'auto',
                                                objectFit: 'contain'
                                            }}
                                        />
                                    )}
                                </div>
                            </div>

                            <AIChatOverlay
                                isOpen={showAiChat}
                                onClose={() => setShowAiChat(false)}
                                currentImage={currentChatImage}
                                width={chatWidth}
                                onResize={setChatWidth}
                            />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
