import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home, Compass, Plus, MessageSquare, FolderClosed, FolderOpen,
  PanelLeftClose, Sparkles, X, ChevronDown, ChevronRight, Trash2,
  RotateCcw, MoreHorizontal, Search, Settings2, GripVertical, Globe, Zap
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { getChatHistory, deleteChatFromHistory, type ChatHistoryItem } from "./RecentChats";
import SettingsPanel from "./SettingsPanel";
import { useMemory } from "@/contexts/MemoryContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const FOLDERS_KEY = "synapse-folders";
const FOLDER_CHATS_KEY = "synapse-folder-chats";
const RECYCLE_BIN_KEY = "synapse-recycle-bin";
const MESSAGES_KEY = "synapse-messages";

interface Folder { id: string; name: string; }
interface RecycleBinItem extends ChatHistoryItem { deletedAt: string; fromFolder?: string; }

function loadFolders(): Folder[] {
  try { return JSON.parse(localStorage.getItem(FOLDERS_KEY) || "[]"); } catch { return []; }
}
function saveFolders(folders: Folder[]) { localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders)); }
function loadFolderChats(): Record<string, string[]> {
  try { return JSON.parse(localStorage.getItem(FOLDER_CHATS_KEY) || "{}"); } catch { return {}; }
}
function saveFolderChats(map: Record<string, string[]>) { localStorage.setItem(FOLDER_CHATS_KEY, JSON.stringify(map)); }
function loadRecycleBin(): RecycleBinItem[] {
  try { return JSON.parse(localStorage.getItem(RECYCLE_BIN_KEY) || "[]"); } catch { return []; }
}
function saveRecycleBin(items: RecycleBinItem[]) { localStorage.setItem(RECYCLE_BIN_KEY, JSON.stringify(items)); }

interface SidebarProps { collapsed: boolean; onToggle: () => void; }

const spring = { type: "spring" as const, stiffness: 300, damping: 30 };

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const [history, setHistory] = useState<ChatHistoryItem[]>([]);
  const [folders, setFolders] = useState<Folder[]>(loadFolders);
  const [folderChats, setFolderChats] = useState<Record<string, string[]>>(loadFolderChats);
  const [openFolders, setOpenFolders] = useState<Set<string>>(new Set());
  const [isAddingFolder, setIsAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [recycleBinOpen, setRecycleBinOpen] = useState(false);
  const [recycleBin, setRecycleBin] = useState<RecycleBinItem[]>(loadRecycleBin);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draggedChat, setDraggedChat] = useState<string | null>(null);
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { userSettings } = useMemory();

  useEffect(() => {
    const allHistory = getChatHistory();
    const allFolderChatIds = new Set(Object.values(folderChats).flat());
    setHistory(allHistory.filter(h => !allFolderChatIds.has(h.id)));
  }, [location.pathname, folderChats]);

  const handleAddFolder = () => {
    if (newFolderName.trim()) {
      const updated = [...folders, { id: `folder-${Date.now()}`, name: newFolderName.trim() }];
      setFolders(updated);
      saveFolders(updated);
      setNewFolderName("");
      setIsAddingFolder(false);
    }
  };

  const handleDeleteFolder = (id: string) => {
    setFolders(prev => prev.filter(f => f.id !== id));
    saveFolders(folders.filter(f => f.id !== id));
    const newFC = { ...folderChats };
    delete newFC[id];
    setFolderChats(newFC);
    saveFolderChats(newFC);
  };

  const toggleFolder = (id: string) => {
    setOpenFolders(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };

  const handleAddChatToFolder = (chatId: string, folderId: string) => {
    const updated = { ...folderChats };
    if (!updated[folderId]) updated[folderId] = [];
    if (!updated[folderId].includes(chatId)) updated[folderId].push(chatId);
    setFolderChats(updated);
    saveFolderChats(updated);
  };

  const handleRemoveChatFromFolder = (chatId: string, folderId: string) => {
    const updated = { ...folderChats };
    updated[folderId] = (updated[folderId] || []).filter(id => id !== chatId);
    setFolderChats(updated);
    saveFolderChats(updated);
  };

  const handleDeleteChat = (chat: ChatHistoryItem, fromFolder?: string) => {
    const binItem: RecycleBinItem = { ...chat, deletedAt: new Date().toISOString(), fromFolder };
    const updatedBin = [binItem, ...recycleBin];
    setRecycleBin(updatedBin);
    saveRecycleBin(updatedBin);
    deleteChatFromHistory(chat.id);
    if (fromFolder) handleRemoveChatFromFolder(chat.id, fromFolder);
    setHistory(prev => prev.filter(h => h.id !== chat.id));
  };

  const handleRestoreChat = (item: RecycleBinItem) => {
    const { deletedAt, fromFolder, ...chatItem } = item;
    const allHistory = getChatHistory();
    allHistory.unshift(chatItem);
    localStorage.setItem("synapse-chat-history", JSON.stringify(allHistory));
    const updatedBin = recycleBin.filter(b => b.id !== item.id);
    setRecycleBin(updatedBin);
    saveRecycleBin(updatedBin);
    setHistory(prev => [chatItem, ...prev]);
  };

  const handlePermanentDelete = (id: string) => {
    const updatedBin = recycleBin.filter(b => b.id !== id);
    setRecycleBin(updatedBin);
    saveRecycleBin(updatedBin);
    try {
      const all = JSON.parse(localStorage.getItem(MESSAGES_KEY) || "{}");
      delete all[id];
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(all));
    } catch {}
  };

  const handleClearRecycleBin = () => {
    if (recycleBin.length === 0) return;
    if (!confirm("Are you sure you want to permanently delete all items in the recycle bin? This cannot be undone.")) return;

    try {
      const allMessages = JSON.parse(localStorage.getItem(MESSAGES_KEY) || "{}");
      recycleBin.forEach(item => {
        delete allMessages[item.id];
      });
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(allMessages));
    } catch {}

    setRecycleBin([]);
    saveRecycleBin([]);
  };

  const handleNewChat = () => navigate(`/chat/chat-${Date.now()}`);

  const getChatById = (chatId: string): ChatHistoryItem | undefined => getChatHistory().find(h => h.id === chatId);

  // Drag handlers
  const onDragStart = (chatId: string) => setDraggedChat(chatId);
  const onDragEnd = () => { setDraggedChat(null); setDragOverFolder(null); };
  const onFolderDragOver = (e: React.DragEvent, folderId: string) => { e.preventDefault(); setDragOverFolder(folderId); };
  const onFolderDrop = (folderId: string) => {
    if (draggedChat) {
      handleAddChatToFolder(draggedChat, folderId);
      setDraggedChat(null);
      setDragOverFolder(null);
    }
  };

  // Filter history by search
  const filteredHistory = searchQuery
    ? history.filter(h => h.title.toLowerCase().includes(searchQuery.toLowerCase()))
    : history;

  const initials = userSettings.displayName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <>
      <AnimatePresence mode="wait">
        {!collapsed && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ ...spring, opacity: { duration: 0.2 } }}
            className="h-screen glass flex flex-col overflow-hidden flex-shrink-0 z-20"
          >
            <div className="flex flex-col h-full p-3 gap-1">
              {/* Logo + collapse */}
              <div className="flex items-center justify-between px-2 py-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center">
                    <Sparkles size={16} className="text-primary" />
                  </div>
                  <span className="text-sm font-semibold text-foreground tracking-wide">synapse</span>
                </div>
                <button onClick={onToggle} className="p-1.5 rounded-md hover:bg-secondary/50 transition-colors text-muted-foreground">
                  <PanelLeftClose size={16} />
                </button>
              </div>

              {/* New Chat */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleNewChat}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary transition-all duration-300 text-sm font-medium"
              >
                <Plus size={16} />
                <span>New Chat</span>
              </motion.button>

              {/* Nav links */}
              <div className="mt-2 space-y-0.5">
                <NavItem icon={Home} label="Home" active={location.pathname === "/"} onClick={() => navigate("/")} />
                <NavItem icon={Zap} label="Web Agent" active={location.pathname === "/web-agent"} onClick={() => navigate("/web-agent")} />
                <NavItem icon={Globe} label="WEB" active={location.pathname === "/web"} onClick={() => navigate("/web")} />
                <NavItem icon={Compass} label="Explore Synapse AI" active={location.pathname === "/explore"} onClick={() => navigate("/explore")} />
              </div>

              {/* Search */}
              <div className="mt-3">
                <button
                  onClick={() => setSearchOpen(!searchOpen)}
                  className="flex items-center gap-2 w-full px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:bg-secondary/40 hover:text-foreground transition-all duration-200"
                >
                  <Search size={14} />
                  <span>Search chats</span>
                </button>
                <AnimatePresence>
                  {searchOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-2 mt-1"
                    >
                      <input
                        autoFocus
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search..."
                        className="w-full bg-secondary/40 rounded-lg px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground outline-none border border-border/30"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Folders */}
              <div className="mt-3">
                <div className="flex items-center justify-between px-2 mb-1">
                  <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Folders</span>
                  <button onClick={() => setIsAddingFolder(true)} className="p-1 rounded hover:bg-secondary/50 transition-colors text-muted-foreground">
                    <Plus size={13} />
                  </button>
                </div>

                <AnimatePresence>
                  {isAddingFolder && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center gap-1.5 px-2 mb-1"
                    >
                      <input
                        autoFocus
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddFolder();
                          if (e.key === "Escape") { setIsAddingFolder(false); setNewFolderName(""); }
                        }}
                        placeholder="Folder name..."
                        className="flex-1 bg-secondary/40 rounded-lg px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground outline-none border border-border/30"
                      />
                      <button onClick={handleAddFolder} className="p-1 rounded hover:bg-secondary/50 text-primary"><Plus size={14} /></button>
                      <button onClick={() => { setIsAddingFolder(false); setNewFolderName(""); }} className="p-1 rounded hover:bg-secondary/50 text-muted-foreground"><X size={14} /></button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {folders.length === 0 && !isAddingFolder && (
                  <p className="px-3 py-1.5 text-xs text-muted-foreground">No folders yet</p>
                )}

                {folders.map((f) => {
                  const isOpen = openFolders.has(f.id);
                  const chatsInFolder = (folderChats[f.id] || []).map(getChatById).filter(Boolean) as ChatHistoryItem[];
                  const isDragOver = dragOverFolder === f.id;
                  return (
                    <div
                      key={f.id}
                      onDragOver={(e) => onFolderDragOver(e, f.id)}
                      onDragLeave={() => setDragOverFolder(null)}
                      onDrop={() => onFolderDrop(f.id)}
                    >
                      <div className={`flex items-center group transition-all duration-200 ${isDragOver ? "bg-primary/10 rounded-lg" : ""}`}>
                        <button
                          onClick={() => toggleFolder(f.id)}
                          className="flex items-center gap-2 flex-1 px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:bg-secondary/40 hover:text-foreground transition-all duration-200"
                        >
                          <motion.div animate={{ rotate: isOpen ? 90 : 0 }} transition={{ duration: 0.2 }}>
                            <ChevronRight size={12} />
                          </motion.div>
                          {isOpen ? <FolderOpen size={14} /> : <FolderClosed size={14} />}
                          <span className="truncate">{f.name}</span>
                          {chatsInFolder.length > 0 && (
                            <span className="text-[10px] text-muted-foreground ml-auto">{chatsInFolder.length}</span>
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteFolder(f.id)}
                          className="p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all duration-200 mr-1"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.25 }}
                            className="ml-4 overflow-hidden"
                          >
                            {chatsInFolder.length === 0 ? (
                              <p className="px-3 py-1 text-[11px] text-muted-foreground">Empty folder</p>
                            ) : (
                              chatsInFolder.map(chat => (
                                <div key={chat.id} className="flex items-center group/chat">
                                  <button
                                    onClick={() => navigate(`/chat/${chat.id}`)}
                                    className="flex items-center gap-2 flex-1 px-3 py-1 rounded-lg text-xs text-muted-foreground hover:bg-secondary/40 hover:text-foreground transition-all duration-200"
                                  >
                                    <MessageSquare size={12} />
                                    <span className="truncate">{chat.title}</span>
                                  </button>
                                  <button
                                    onClick={() => handleRemoveChatFromFolder(chat.id, f.id)}
                                    className="p-0.5 rounded hover:bg-secondary/50 text-muted-foreground opacity-0 group-hover/chat:opacity-100 transition-all duration-200 mr-1"
                                    title="Remove from folder"
                                  >
                                    <X size={11} />
                                  </button>
                                </div>
                              ))
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>

              {/* History */}
              <div className="mt-3 flex-1 overflow-y-auto">
                <div className="flex items-center justify-between px-2 mb-1">
                  <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">History</span>
                </div>
                {filteredHistory.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">{searchQuery ? "No results" : "No chats yet"}</p>
                ) : (
                  filteredHistory.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center group"
                      draggable
                      onDragStart={() => onDragStart(h.id)}
                      onDragEnd={onDragEnd}
                    >
                      <div className="p-0.5 cursor-grab text-muted-foreground/30 group-hover:text-muted-foreground/60 transition-colors">
                        <GripVertical size={10} />
                      </div>
                      <button
                        onClick={() => navigate(`/chat/${h.id}`)}
                        className="flex items-center gap-2 flex-1 px-2 py-1.5 rounded-lg text-sm text-muted-foreground hover:bg-secondary/40 hover:text-foreground transition-all duration-200"
                      >
                        <MessageSquare size={14} />
                        <span className="truncate">{h.title}</span>
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-1 rounded hover:bg-secondary/50 text-muted-foreground opacity-0 group-hover:opacity-100 transition-all duration-200 mr-1">
                            <MoreHorizontal size={13} />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="right" align="start" className="w-44">
                          {folders.length > 0 && (
                            <>
                              {folders.map(f => (
                                <DropdownMenuItem key={f.id} onClick={() => handleAddChatToFolder(h.id, f.id)}>
                                  <FolderClosed size={13} className="mr-2" />
                                  <span className="truncate">Add to {f.name}</span>
                                </DropdownMenuItem>
                              ))}
                              <DropdownMenuSeparator />
                            </>
                          )}
                          <DropdownMenuItem onClick={() => handleDeleteChat(h)} className="text-destructive focus:text-destructive">
                            <Trash2 size={13} className="mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ))
                )}
              </div>

              {/* User Profile with Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2.5 px-2 py-2.5 mt-1 rounded-xl hover:bg-secondary/30 transition-all duration-200 cursor-pointer w-full text-left">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{userSettings.displayName}</p>
                    </div>
                    <ChevronDown size={14} className="text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="w-64 mb-1">
                  <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
                    <Settings2 size={14} className="mr-2" />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setRecycleBinOpen(!recycleBinOpen)}>
                    <Trash2 size={14} className="mr-2" />
                    Recycle Bin
                    {recycleBin.length > 0 && (
                      <span className="ml-auto text-[10px] bg-secondary/60 px-1.5 py-0.5 rounded-full text-muted-foreground">{recycleBin.length}</span>
                    )}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Recycle Bin Panel */}
              <AnimatePresence>
                {recycleBinOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="glass-card rounded-xl p-2 max-h-48 overflow-y-auto"
                  >
                    <div className="flex items-center justify-between px-2 py-1 mb-1 border-b border-border/20 pb-1.5">
                      <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Recycle Bin</span>
                      <div className="flex items-center gap-1">
                        {recycleBin.length > 0 && (
                          <button
                            onClick={handleClearRecycleBin}
                            className="px-2 py-0.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive text-[10px] font-medium transition-all"
                          >
                            Clear All
                          </button>
                        )}
                        <button onClick={() => setRecycleBinOpen(false)} className="p-0.5 rounded hover:bg-secondary/50 text-muted-foreground transition-all">
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                    {recycleBin.length === 0 ? (
                      <p className="px-2 py-2 text-[11px] text-muted-foreground text-center">Recycle bin is empty</p>
                    ) : (
                      recycleBin.map(item => (
                        <div key={item.id} className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-secondary/30 transition-all duration-200 group">
                          <MessageSquare size={12} className="text-muted-foreground flex-shrink-0" />
                          <span className="text-xs text-muted-foreground truncate flex-1">{item.title}</span>
                          <button onClick={() => handleRestoreChat(item)} className="p-0.5 rounded hover:bg-primary/20 text-muted-foreground hover:text-primary opacity-0 group-hover:opacity-100 transition-all" title="Restore">
                            <RotateCcw size={11} />
                          </button>
                          <button onClick={() => handlePermanentDelete(item.id)} className="p-0.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all" title="Delete permanently">
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ))
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Settings Panel */}
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}

function NavItem({ icon: Icon, label, active, onClick }: { icon: any; label: string; active: boolean; onClick: () => void }) {
  return (
    <motion.button
      whileHover={{ x: 2 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
        active ? "bg-secondary/60 text-foreground font-medium" : "text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
      }`}
    >
      <Icon size={16} />
      <span>{label}</span>
    </motion.button>
  );
}
