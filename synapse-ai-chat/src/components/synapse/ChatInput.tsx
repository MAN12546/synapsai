import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Paperclip, Globe, Mic, X, FileIcon, Square, ArrowUp } from "lucide-react";
import type { AttachedFile } from "@/pages/Chat";

interface ChatInputProps {
  onSubmit?: (message: string, attachments?: AttachedFile[]) => void;
  onStop?: () => void;
  isLoading?: boolean;
  selectedModel?: string;
  defaultValue?: string;
}

export default function ChatInput({ onSubmit, onStop, isLoading, selectedModel, defaultValue = "" }: ChatInputProps) {
  const [value, setValue] = useState(defaultValue);
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync defaultValue when it changes from parent (quick actions)
  useEffect(() => {
    if (defaultValue) {
      setValue(defaultValue);
      // Focus the textarea
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [defaultValue]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim() || attachments.length > 0) {
      onSubmit?.(value, attachments.length > 0 ? attachments : undefined);
      setValue("");
      setAttachments([]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => resolve(ev.target?.result as string || "");
      reader.onerror = () => resolve("[Could not read file]");
      reader.readAsText(file);
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    await processFiles(Array.from(files));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const processFiles = async (files: File[]) => {
    for (const file of files) {
      const attached: AttachedFile = { name: file.name, type: file.type, size: file.size };
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          attached.dataUrl = ev.target?.result as string;
          setAttachments((prev) => [...prev, attached]);
        };
        reader.readAsDataURL(file);
      } else {
        attached.textContent = await readFileAsText(file);
        setAttachments((prev) => [...prev, attached]);
      }
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Drag & drop
  const [dragOver, setDragOver] = useState(false);
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setDragOver(true); };
  const handleDragLeave = () => setDragOver(false);
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) await processFiles(files);
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + "px";
    }
  }, [value]);

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.4 }}
      className="w-full max-w-4xl mx-auto"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Attachment previews */}
      <AnimatePresence>
        {attachments.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex flex-wrap gap-2 mb-2 px-1"
          >
            {attachments.map((file, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg glass-card text-xs text-muted-foreground group"
              >
                {file.type.startsWith("image/") && file.dataUrl ? (
                  <img src={file.dataUrl} alt={file.name} className="w-8 h-8 rounded object-cover" />
                ) : (
                  <FileIcon size={14} />
                )}
                <span className="truncate max-w-[100px]">{file.name}</span>
                <button type="button" onClick={() => removeAttachment(i)} className="p-0.5 rounded hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors">
                  <X size={12} />
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`glass-input rounded-2xl px-3 sm:px-4 py-3 flex items-center gap-2 sm:gap-3 transition-all duration-200 ${dragOver ? "ring-2 ring-primary/50 bg-primary/5" : "focus-within:ring-1 focus-within:ring-primary/30"}`}>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={dragOver ? "Drop files here..." : "Ask Synapse AI..."}
          rows={1}
          className="flex-1 min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none resize-none max-h-[120px] py-1"
        />
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          {selectedModel && (
            <span className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-secondary/50 text-[10px] text-muted-foreground truncate max-w-[120px]">
              {selectedModel}
            </span>
          )}

          <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileSelect} />
          <button type="button" onClick={() => fileInputRef.current?.click()} className="p-2 rounded-xl hover:bg-secondary/50 transition-colors text-muted-foreground">
            <Paperclip size={18} />
          </button>

          {isLoading ? (
            <button type="button" onClick={onStop} className="p-2 rounded-xl bg-destructive/10 hover:bg-destructive/20 transition-colors text-destructive" title="Stop generating">
              <Square size={16} fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!value.trim() && attachments.length === 0}
              className="p-2 rounded-xl bg-primary/10 hover:bg-primary/20 transition-colors text-primary disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ArrowUp size={18} />
            </button>
          )}
        </div>
      </div>
    </motion.form>
  );
}
