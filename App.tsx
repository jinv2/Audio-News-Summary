import React, { useState, useRef, useCallback } from 'react';
import { summarizeArticle, generateSpeech } from './services/geminiService';
import { decode, decodeAudioData } from './utils/audioUtils';
import { LoadingIcon, PlayIcon, PauseIcon, SpeakerIcon, ErrorIcon } from './components/icons';

const App: React.FC = () => {
    const [articleText, setArticleText] = useState<string>('');
    const [summary, setSummary] = useState<string>('');
    const [audioB64, setAudioB64] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [loadingMessage, setLoadingMessage] = useState<string>('');
    const [error, setError] = useState<string | null>(null);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);

    const audioContextRef = useRef<AudioContext | null>(null);
    const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
    const audioBufferRef = useRef<AudioBuffer | null>(null);

    const stopPlayback = useCallback(() => {
        if (audioSourceRef.current) {
            audioSourceRef.current.stop();
            audioSourceRef.current.disconnect();
            audioSourceRef.current = null;
        }
        setIsPlaying(false);
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!articleText.trim()) {
            setError('Please paste an article text to summarize.');
            return;
        }

        stopPlayback();
        setError(null);
        setSummary('');
        setAudioB64(null);
        audioBufferRef.current = null;
        setIsLoading(true);

        try {
            setLoadingMessage('Crafting your summary...');
            const summaryText = await summarizeArticle(articleText);
            setSummary(summaryText);

            setLoadingMessage('Generating audio...');
            const audioData = await generateSpeech(summaryText);
            setAudioB64(audioData);
        } catch (err) {
            console.error(err);
            setError('An error occurred. Please check the console for details and try again.');
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    };

    const handlePlayPause = async () => {
        if (isPlaying) {
            stopPlayback();
            return;
        }
        
        if (!audioContextRef.current) {
            // FIX: Cast window to `any` to allow access to `webkitAudioContext` for older browser compatibility.
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }

        // Resume context if it was suspended
        if (audioContextRef.current.state === 'suspended') {
            await audioContextRef.current.resume();
        }

        setIsPlaying(true);

        try {
            if (!audioBufferRef.current && audioB64) {
                const decodedBytes = decode(audioB64);
                audioBufferRef.current = await decodeAudioData(decodedBytes, audioContextRef.current, 24000, 1);
            }

            if (audioBufferRef.current) {
                const source = audioContextRef.current.createBufferSource();
                source.buffer = audioBufferRef.current;
                source.connect(audioContextRef.current.destination);
                source.onended = () => {
                    setIsPlaying(false);
                    audioSourceRef.current = null;
                };
                source.start();
                audioSourceRef.current = source;
            }
        } catch (err) {
            console.error("Error playing audio: ", err);
            setError("Could not play the audio. Please try again.");
            setIsPlaying(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-900 text-slate-200 flex flex-col items-center justify-center p-4 font-sans">
            <div className="w-full max-w-2xl mx-auto">
                <header className="text-center mb-8">
                    <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">Audio News Summary</h1>
                    <p className="text-lg text-slate-400">Your news, summarized and spoken.</p>
                </header>

                <div className="bg-slate-800 p-6 rounded-2xl shadow-2xl shadow-cyan-500/10 border border-slate-700">
                    <form onSubmit={handleSubmit}>
                        <label htmlFor="article" className="block text-lg font-medium text-cyan-400 mb-2">
                            Paste your news article below
                        </label>
                        <textarea
                            id="article"
                            value={articleText}
                            onChange={(e) => setArticleText(e.target.value)}
                            placeholder="Paste the full text of a news article here..."
                            className="w-full h-48 p-4 bg-slate-900 border-2 border-slate-600 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-colors duration-300 resize-none text-slate-300"
                            disabled={isLoading}
                        />
                        <button
                            type="submit"
                            disabled={isLoading || !articleText.trim()}
                            className="mt-4 w-full flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 disabled:scale-100"
                        >
                            {isLoading ? 'Generating...' : 'Summarize & Listen'}
                        </button>
                    </form>
                </div>

                {isLoading && (
                    <div className="mt-8 flex flex-col items-center justify-center text-center">
                        <LoadingIcon />
                        <p className="text-lg text-cyan-400 mt-4 animate-pulse">{loadingMessage}</p>
                    </div>
                )}
                
                {error && (
                    <div className="mt-8 bg-red-900/50 border border-red-700 text-red-300 p-4 rounded-lg flex items-center gap-3">
                       <ErrorIcon />
                       <span>{error}</span>
                    </div>
                )}

                {summary && audioB64 && !isLoading && (
                    <div className="mt-8 bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-700 animate-fade-in">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-2xl font-bold text-cyan-400">Your Summary</h2>
                            <button
                                onClick={handlePlayPause}
                                className={`flex items-center justify-center w-14 h-14 rounded-full transition-all duration-300 ${isPlaying ? 'bg-amber-500 hover:bg-amber-400' : 'bg-cyan-600 hover:bg-cyan-500'}`}
                                aria-label={isPlaying ? 'Pause summary' : 'Play summary'}
                            >
                                {isPlaying ? <PauseIcon /> : <PlayIcon />}
                            </button>
                        </div>
                        <div className="prose prose-invert max-w-none text-slate-300 leading-relaxed">
                            <p>{summary}</p>
                        </div>
                    </div>
                )}
                 
                 {!isLoading && !summary && !error && (
                     <div className="mt-8 text-center text-slate-500">
                        <SpeakerIcon />
                        <p className="mt-2">Your audio summary will appear here.</p>
                     </div>
                 )}
            </div>
        </div>
    );
};

export default App;