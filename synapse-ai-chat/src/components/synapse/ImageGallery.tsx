import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ImageIcon, Trash2, X, Download, ChevronDown, ChevronRight } from "lucide-react";
import { loadImageGallery, deleteFromGallery, clearGallery, type GeneratedImage } from "@/lib/image-gen";

export default function ImageGallery() {
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);

  useEffect(() => {
    setImages(loadImageGallery());
  }, [isOpen]);

  const handleDelete = (id: string) => {
    deleteFromGallery(id);
    setImages(prev => prev.filter(img => img.id !== id));
    if (selectedImage?.id === id) setSelectedImage(null);
  };

  const handleDownload = (image: GeneratedImage) => {
    const link = document.createElement("a");
    link.href = image.imageData;
    link.download = `synapse-${image.id}.png`;
    link.click();
  };

  return (
    <div>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 w-full px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:bg-secondary/40 hover:text-foreground transition-all duration-200"
      >
        <motion.div animate={{ rotate: isOpen ? 90 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronRight size={12} />
        </motion.div>
        <ImageIcon size={14} />
        <span>Generated Images</span>
        {images.length > 0 && (
          <span className="ml-auto text-[10px] bg-secondary/50 px-1.5 py-0.5 rounded-full">{images.length}</span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="ml-4 mt-1 space-y-1 overflow-hidden"
          >
            {images.length === 0 ? (
              <p className="px-3 py-1.5 text-[11px] text-muted-foreground">No images yet. Ask Synapse to create one!</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1 px-1">
                  {images.slice(0, 9).map((img) => (
                    <button
                      key={img.id}
                      onClick={() => setSelectedImage(img)}
                      className="aspect-square rounded-lg overflow-hidden border border-border/20 hover:border-primary/40 transition-all"
                    >
                      <img src={img.imageData} alt={img.prompt} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                {images.length > 9 && (
                  <p className="px-3 text-[10px] text-muted-foreground">+{images.length - 9} more</p>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Image Preview Modal */}
      <AnimatePresence>
        {selectedImage && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedImage(null)}
              className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="glass rounded-2xl overflow-hidden max-w-lg w-full">
                <div className="flex items-center justify-between p-3">
                  <span className="text-xs text-muted-foreground truncate flex-1">{selectedImage.prompt}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => handleDownload(selectedImage)} className="p-1.5 rounded-lg hover:bg-secondary/50 text-muted-foreground">
                      <Download size={14} />
                    </button>
                    <button onClick={() => handleDelete(selectedImage.id)} className="p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive">
                      <Trash2 size={14} />
                    </button>
                    <button onClick={() => setSelectedImage(null)} className="p-1.5 rounded-lg hover:bg-secondary/50 text-muted-foreground">
                      <X size={14} />
                    </button>
                  </div>
                </div>
                <img src={selectedImage.imageData} alt={selectedImage.prompt} className="w-full" />
                <div className="p-3 text-[11px] text-muted-foreground">
                  {new Date(selectedImage.timestamp).toLocaleString()}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}