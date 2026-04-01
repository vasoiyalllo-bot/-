import { GoogleGenAI } from "@google/genai";
import React, { useState, useRef, useEffect, ChangeEvent } from "react";
import { 
  Upload, 
  Image as ImageIcon, 
  Sparkles, 
  Loader2, 
  Download, 
  RefreshCw, 
  MessageSquare, 
  PlusCircle, 
  Send,
  User,
  Bot,
  Settings,
  ChevronRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

type Tab = "edit" | "generate" | "chat" | "combine";

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("edit");
  
  // Edit State
  const [editImage, setEditImage] = useState<string | null>(null);
  const [editedImage, setEditedImage] = useState<string | null>(null);
  const [editPrompt, setEditPrompt] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  
  // Combine State
  const [combineImage1, setCombineImage1] = useState<string | null>(null);
  const [combineImage2, setCombineImage2] = useState<string | null>(null);
  const [combinedImage, setCombinedImage] = useState<string | null>(null);
  const [combinePrompt, setCombinePrompt] = useState("");
  const [isCombining, setIsCombining] = useState(false);
  
  // Generate State
  const [genPrompt, setGenPrompt] = useState("");
  const [genSize, setGenSize] = useState<"1K" | "2K" | "4K">("1K");
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);

  // Chat State
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "bot"; content: string }[]>([]);
  const [isChatting, setIsChatting] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(selected);
      }
    };
    checkKey();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditImage(reader.result as string);
        setEditedImage(null);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditImage = async () => {
    if (!editImage || !editPrompt) return;
    setIsEditing(true);
    setError(null);
    try {
      const base64Data = editImage.split(",")[1];
      const mimeType = editImage.split(";")[0].split(":")[1];
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: {
          parts: [{ inlineData: { data: base64Data, mimeType } }, { text: editPrompt }],
        },
      });
      const part = response.candidates[0].content.parts.find(p => p.inlineData);
      if (part?.inlineData) {
        setEditedImage(`data:image/png;base64,${part.inlineData.data}`);
      } else {
        setError("Could not generate image. " + response.text);
      }
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("429") || msg.includes("quota")) {
        setError("Limit reached. Please wait 1-2 minutes before trying again.");
      } else {
        setError(msg || "Error processing image");
      }
    } finally {
      setIsEditing(false);
    }
  };

  const handleCombineImages = async () => {
    if (!combineImage1 || !combineImage2 || !combinePrompt) return;
    setIsCombining(true);
    setError(null);
    try {
      const b1 = combineImage1.split(",")[1];
      const m1 = combineImage1.split(";")[0].split(":")[1];
      const b2 = combineImage2.split(",")[1];
      const m2 = combineImage2.split(";")[0].split(":")[1];

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: {
          parts: [
            { inlineData: { data: b1, mimeType: m1 } },
            { inlineData: { data: b2, mimeType: m2 } },
            { text: combinePrompt }
          ],
        },
      });
      const part = response.candidates[0].content.parts.find(p => p.inlineData);
      if (part?.inlineData) {
        setCombinedImage(`data:image/png;base64,${part.inlineData.data}`);
      } else {
        setError("Could not combine images. " + response.text);
      }
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("429") || msg.includes("quota")) {
        setError("Limit reached. Please wait 1-2 minutes before trying again.");
      } else {
        setError(msg || "Error combining images");
      }
    } finally {
      setIsCombining(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!genPrompt) return;
    if (!hasApiKey && window.aistudio) {
      await window.aistudio.openSelectKey();
      setHasApiKey(true);
      return;
    }

    setIsGenerating(true);
    setError(null);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-pro-image-preview",
        contents: { parts: [{ text: genPrompt }] },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
            imageSize: genSize
          }
        }
      });
      const part = response.candidates[0].content.parts.find(p => p.inlineData);
      if (part?.inlineData) {
        setGeneratedImage(`data:image/png;base64,${part.inlineData.data}`);
      } else {
        setError("Could not generate image.");
      }
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("Requested entity was not found")) {
        setHasApiKey(false);
        setError("API Key error. Please re-select your key.");
      } else if (msg.includes("429") || msg.includes("quota")) {
        setError("Limit reached. Please wait 1-2 minutes before trying again.");
      } else {
        setError(msg || "Error generating image");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setChatInput("");
    setIsChatting(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: userMsg,
        config: {
          systemInstruction: "You are a helpful AI assistant for the Magic Mirror AI Editor. You help users with creative ideas for photo editing and image generation.",
        },
      });
      setMessages(prev => [...prev, { role: "bot", content: response.text || "No response" }]);
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("429") || msg.includes("quota")) {
        setError("Chat limit reached. Please wait a moment.");
      } else {
        setError(msg || "Chat error");
      }
    } finally {
      setIsChatting(false);
    }
  };

  const downloadImage = (url: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = "ai-image.png";
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans selection:bg-indigo-100">
      {/* Sidebar Navigation */}
      <aside className="fixed left-0 top-0 bottom-0 w-20 lg:w-64 bg-white border-r border-slate-200 flex flex-col z-50">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-100 shrink-0">
            <Sparkles size={20} />
          </div>
          <h1 className="hidden lg:block text-xl font-bold tracking-tight text-slate-800">Magic Mirror AI</h1>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-2">
          <div className="px-4 py-2 mb-2">
            <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.2em] bg-indigo-50 px-2 py-1 rounded-md">Pro Mode</span>
          </div>
          <button 
            onClick={() => setActiveTab("edit")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === "edit" ? "bg-indigo-50 text-indigo-600 font-semibold" : "text-slate-500 hover:bg-slate-50"}`}
          >
            <ImageIcon size={20} />
            <span className="hidden lg:block">AI Editor</span>
          </button>
          <button 
            onClick={() => setActiveTab("combine")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === "combine" ? "bg-indigo-50 text-indigo-600 font-semibold" : "text-slate-500 hover:bg-slate-50"}`}
          >
            <RefreshCw size={20} />
            <span className="hidden lg:block">Photo Merger</span>
          </button>
          <button 
            onClick={() => setActiveTab("generate")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === "generate" ? "bg-indigo-50 text-indigo-600 font-semibold" : "text-slate-500 hover:bg-slate-50"}`}
          >
            <PlusCircle size={20} />
            <span className="hidden lg:block">Image Generator</span>
          </button>
          <button 
            onClick={() => setActiveTab("chat")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === "chat" ? "bg-indigo-50 text-indigo-600 font-semibold" : "text-slate-500 hover:bg-slate-50"}`}
          >
            <MessageSquare size={20} />
            <span className="hidden lg:block">AI Assistant</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="hidden lg:block bg-slate-50 rounded-xl p-3 text-[10px] text-slate-400 font-mono uppercase tracking-widest">
            Gemini 3.1 Pro & 2.5 Flash
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="pl-20 lg:pl-64 min-h-screen flex flex-col">
        <header className="h-20 border-b border-slate-200 bg-white/80 backdrop-blur-md sticky top-0 z-40 px-8 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-700 capitalize">{activeTab} Mode</h2>
          {activeTab === "generate" && !hasApiKey && (
            <button 
              onClick={() => window.aistudio?.openSelectKey()}
              className="text-xs bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-100 font-medium hover:bg-amber-100 transition-colors flex items-center gap-2"
            >
              <Settings size={14} />
              Setup API Key
            </button>
          )}
        </header>

        <div className="flex-1 p-8 max-w-6xl mx-auto w-full">
          <AnimatePresence mode="wait">
            {activeTab === "combine" && (
              <motion.div 
                key="combine"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-8"
              >
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/60 flex flex-col aspect-square">
                      <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Photo 1</h3>
                      {!combineImage1 ? (
                        <label className="flex-1 border-2 border-dashed border-slate-100 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-colors">
                          <Upload size={20} className="text-slate-300 mb-1" />
                          <span className="text-[10px] text-slate-400">Upload</span>
                          <input type="file" className="hidden" accept="image/*" onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const r = new FileReader();
                              r.onload = () => setCombineImage1(r.result as string);
                              r.readAsDataURL(f);
                            }
                          }} />
                        </label>
                      ) : (
                        <div className="flex-1 relative group">
                          <img src={combineImage1} className="w-full h-full object-cover rounded-lg" />
                          <button onClick={() => setCombineImage1(null)} className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                            <RefreshCw size={10} />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/60 flex flex-col aspect-square">
                      <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Photo 2</h3>
                      {!combineImage2 ? (
                        <label className="flex-1 border-2 border-dashed border-slate-100 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-colors">
                          <Upload size={20} className="text-slate-300 mb-1" />
                          <span className="text-[10px] text-slate-400">Upload</span>
                          <input type="file" className="hidden" accept="image/*" onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const r = new FileReader();
                              r.onload = () => setCombineImage2(r.result as string);
                              r.readAsDataURL(f);
                            }
                          }} />
                        </label>
                      ) : (
                        <div className="flex-1 relative group">
                          <img src={combineImage2} className="w-full h-full object-cover rounded-lg" />
                          <button onClick={() => setCombineImage2(null)} className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                            <RefreshCw size={10} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/60">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">Merge Instructions</h3>
                    <textarea 
                      value={combinePrompt}
                      onChange={(e) => setCombinePrompt(e.target.value)}
                      placeholder="e.g., 'Place the person from photo 1 into the background of photo 2 naturally'"
                      className="w-full h-24 p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-sm"
                    />
                    <button 
                      onClick={handleCombineImages}
                      disabled={!combineImage1 || !combineImage2 || !combinePrompt || isCombining}
                      className="w-full mt-4 bg-indigo-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
                    >
                      {isCombining ? <Loader2 className="animate-spin" /> : <RefreshCw size={18} />}
                      Combine Photos
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/60 flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Combined Result</h3>
                    {combinedImage && (
                      <button onClick={() => downloadImage(combinedImage)} className="text-xs text-indigo-600 font-medium hover:underline">Download</button>
                    )}
                  </div>
                  <div className="flex-1 bg-slate-50 rounded-2xl flex items-center justify-center overflow-hidden border border-slate-100">
                    {isCombining ? (
                      <div className="text-center space-y-3">
                        <Loader2 className="animate-spin text-indigo-600 mx-auto" size={32} />
                        <p className="text-xs text-slate-400 font-medium animate-pulse">Merging your photos...</p>
                      </div>
                    ) : combinedImage ? (
                      <img src={combinedImage} className="w-full h-full object-contain" />
                    ) : (
                      <div className="text-center opacity-20">
                        <ImageIcon size={48} className="mx-auto mb-2" />
                        <p className="text-xs font-bold uppercase tracking-widest">Preview</p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "edit" && (
              <motion.div 
                key="edit"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-8"
              >
                <div className="space-y-6">
                  <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/60 min-h-[400px] flex flex-col">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Source Image</h3>
                      {editImage && (
                        <button onClick={() => fileInputRef.current?.click()} className="text-xs text-indigo-600 font-medium hover:underline">Replace</button>
                      )}
                    </div>
                    {!editImage ? (
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-4 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all"
                      >
                        <Upload className="text-slate-300" size={32} />
                        <p className="text-sm text-slate-400 font-medium">Upload photo to edit</p>
                      </div>
                    ) : (
                      <img src={editImage} className="flex-1 object-contain rounded-xl bg-slate-50" />
                    )}
                    <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
                  </div>

                  <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/60">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">Instructions</h3>
                    <textarea 
                      value={editPrompt}
                      onChange={(e) => setEditPrompt(e.target.value)}
                      placeholder="e.g., 'Add a larger black man behind who hugs him and kisses him on the cheek'"
                      className="w-full h-32 p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-sm"
                    />
                    <button 
                      onClick={handleEditImage}
                      disabled={!editImage || !editPrompt || isEditing}
                      className="w-full mt-4 bg-indigo-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
                    >
                      {isEditing ? <Loader2 className="animate-spin" /> : <Sparkles size={18} />}
                      Process Edit
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/60 flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Result</h3>
                    {editedImage && (
                      <button onClick={() => downloadImage(editedImage)} className="text-xs text-indigo-600 font-medium hover:underline">Download</button>
                    )}
                  </div>
                  <div className="flex-1 bg-slate-50 rounded-2xl flex items-center justify-center overflow-hidden border border-slate-100">
                    {isEditing ? (
                      <div className="text-center space-y-3">
                        <Loader2 className="animate-spin text-indigo-600 mx-auto" size={32} />
                        <p className="text-xs text-slate-400 font-medium animate-pulse">AI is reimagining your photo...</p>
                      </div>
                    ) : editedImage ? (
                      <img src={editedImage} className="w-full h-full object-contain" />
                    ) : (
                      <ImageIcon className="text-slate-200" size={48} />
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "generate" && (
              <motion.div 
                key="generate"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="max-w-2xl mx-auto space-y-8"
              >
                <div className="bg-white rounded-3xl p-8 shadow-sm border border-slate-200/60 space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Prompt</label>
                    <textarea 
                      value={genPrompt}
                      onChange={(e) => setGenPrompt(e.target.value)}
                      placeholder="Describe the image you want to create in detail..."
                      className="w-full h-40 p-5 bg-slate-50 border border-slate-200 rounded-3xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-base"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Image Quality</label>
                    <div className="flex gap-3">
                      {(["1K", "2K", "4K"] as const).map(size => (
                        <button 
                          key={size}
                          onClick={() => setGenSize(size)}
                          className={`flex-1 py-3 rounded-xl border transition-all font-bold text-sm ${genSize === size ? "bg-indigo-600 border-indigo-600 text-white shadow-md" : "bg-white border-slate-200 text-slate-500 hover:border-indigo-300"}`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button 
                    onClick={handleGenerateImage}
                    disabled={isGenerating || !genPrompt}
                    className="w-full bg-indigo-600 text-white py-5 rounded-3xl font-bold text-lg shadow-xl shadow-indigo-100 hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-3 transition-all"
                  >
                    {isGenerating ? <Loader2 className="animate-spin" /> : <PlusCircle size={22} />}
                    Generate Masterpiece
                  </button>
                </div>

                {generatedImage && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/60 relative group"
                  >
                    <img src={generatedImage} className="w-full rounded-2xl shadow-inner" />
                    <button 
                      onClick={() => downloadImage(generatedImage)}
                      className="absolute bottom-8 right-8 bg-white/90 backdrop-blur px-4 py-2 rounded-xl shadow-lg text-indigo-600 font-bold text-sm flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Download size={16} />
                      Save Image
                    </button>
                  </motion.div>
                )}
              </motion.div>
            )}

            {activeTab === "chat" && (
              <motion.div 
                key="chat"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="h-[calc(100vh-12rem)] flex flex-col bg-white rounded-3xl shadow-sm border border-slate-200/60 overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-40">
                      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
                        <MessageSquare size={32} />
                      </div>
                      <p className="text-sm font-medium">Start a conversation with Gemini 3.1 Pro</p>
                    </div>
                  )}
                  {messages.map((msg, i) => (
                    <div key={i} className={`flex gap-4 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${msg.role === "user" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"}`}>
                        {msg.role === "user" ? <User size={16} /> : <Bot size={16} />}
                      </div>
                      <div className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed ${msg.role === "user" ? "bg-indigo-600 text-white" : "bg-slate-50 text-slate-700"}`}>
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  {isChatting && (
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                        <Bot size={16} />
                      </div>
                      <div className="bg-slate-50 p-4 rounded-2xl flex gap-1">
                        <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" />
                        <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:0.2s]" />
                        <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:0.4s]" />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="p-6 border-t border-slate-100 bg-slate-50/50">
                  <form 
                    onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
                    className="flex gap-3"
                  >
                    <input 
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask Gemini anything..."
                      className="flex-1 bg-white border border-slate-200 rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                    <button 
                      type="submit"
                      disabled={!chatInput.trim() || isChatting}
                      className="bg-indigo-600 text-white w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-100 hover:bg-indigo-700 disabled:opacity-50 transition-all"
                    >
                      <Send size={20} />
                    </button>
                  </form>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {error && (
          <div className="fixed bottom-8 right-8 bg-red-50 border border-red-100 text-red-600 px-6 py-4 rounded-2xl shadow-xl flex items-center gap-3 z-[100]">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <p className="text-sm font-bold">{error}</p>
            <button onClick={() => setError(null)} className="ml-4 text-xs font-bold uppercase tracking-widest opacity-50 hover:opacity-100">Dismiss</button>
          </div>
        )}
      </main>
    </div>
  );
}
