"use client";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Network, Lightbulb, MessageSquare, Sun, Moon, Layers,
  GraduationCap, BookOpen, TrendingUp, Sparkles, Settings, X,
  PenTool, ChevronDown, Compass, FolderKanban, Utensils,
} from "lucide-react";

const GROUPS = [
  { id: "create", label: "Crea", icon: Layers, items: [
    { id: "creation", label: "Idee e cattura", icon: Sparkles },
    { id: "opportunities", label: "Opportunità", icon: Lightbulb },
  ]},
  { id: "work", label: "Realizza", icon: FolderKanban, items: [
    { id: "work", label: "Progetti e attività", icon: FolderKanban },
  ]},
  { id: "growth", label: "Cura e crescita", icon: GraduationCap, items: [
    { id: "growth", label: "Competenze e apprendimento", icon: GraduationCap },
    { id: "thesis", label: "Tesi e ricerca", icon: PenTool },
    { id: "nutrition", label: "Diario alimentare", icon: Utensils },
  ]},
  { id: "explore", label: "Esplora", icon: Compass, items: [
    { id: "graph", label: "Mappa personale", icon: Network },
    { id: "knowledge", label: "Note e conoscenza", icon: BookOpen },
    { id: "market", label: "Mercato", icon: TrendingUp },
    { id: "insights", label: "Progressi e analisi", icon: Sparkles },
    { id: "chat", label: "Assistente personale", icon: MessageSquare },
  ]},
];

export function Sidebar({ active, onChange, isOpen, onClose }: {
  active: string; onChange: (id: string) => void; isOpen: boolean; onClose: () => void;
}) {
  const [dark, setDark] = useState(true);
  const [themeReady, setThemeReady] = useState(false);
  const activeGroup = GROUPS.find(group => group.items.some(item => item.id === active))?.id || null;
  const [expanded, setExpanded] = useState<string | null>(activeGroup);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("pog_theme");
      if (saved === "light" || saved === "dark") setDark(saved === "dark");
    } catch {
      // Theme remains usable for this session when browser storage is unavailable.
    } finally {
      setThemeReady(true);
    }
  }, []);
  useEffect(() => {
    if (!themeReady) return;
    document.documentElement.classList.toggle("dark", dark);
    try {
      window.localStorage.setItem("pog_theme", dark ? "dark" : "light");
    } catch {
      // Do not block workspace navigation when storage is disabled.
    }
  }, [dark, themeReady]);
  useEffect(() => {
    if (!themeReady) return;
    const syncTheme = (event: StorageEvent) => {
      if (event.key === "pog_theme" && (event.newValue === "light" || event.newValue === "dark")) {
        setDark(event.newValue === "dark");
      }
    };
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, [themeReady]);
  useEffect(() => { if (activeGroup) setExpanded(activeGroup); }, [activeGroup]);

  const navigate = (id: string) => { onChange(id); onClose(); };

  return (
    <>
      {isOpen && <button type="button" aria-label="Chiudi menu" className="sidebar-backdrop fixed inset-0 bg-black/55 backdrop-blur-sm z-40 min-[761px]:hidden" onClick={onClose} />}
      <aside aria-label="Navigazione principale" className={`app-sidebar fixed min-[761px]:static inset-y-0 left-0 z-50 flex flex-col transition-transform duration-300 ${isOpen ? "translate-x-0" : "-translate-x-full min-[761px]:translate-x-0"}`}
        style={{ background: "var(--sidebar)", borderRight: "1px solid var(--border)" }}>
        <div className="sidebar-inner flex flex-col h-full overflow-y-auto overscroll-contain">
          <div className="sidebar-brand flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="sidebar-brand-mark flex items-center justify-center text-white shrink-0">
                <Network size={19} strokeWidth={2.2}/>
              </div>
              <div className="sidebar-brand-copy min-w-0">
                <div className="text-[13px] font-bold tracking-tight truncate">Personal Intelligence</div>
                <div className="text-[10px] uppercase tracking-[.15em] mt-0.5" style={{ color: "var(--text-muted)" }}>Il tuo spazio di lavoro</div>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Chiudi menu" className="sidebar-close min-[761px]:hidden p-2 rounded-lg hover:bg-white/5" style={{ color: "var(--text-muted)" }}><X size={18}/></button>
          </div>

          <nav className="sidebar-nav" aria-label="Sezioni">
            <div className="sidebar-nav-label">Workspace</div>
            <button type="button" onClick={() => navigate("overview")} aria-current={active === "overview" ? "page" : undefined}
              className={`sidebar-overview ${active === "overview" ? "is-active" : ""}`}>
              <LayoutDashboard size={17} strokeWidth={2}/><span>Panoramica</span>
            </button>
            <div className="sidebar-groups">
              {GROUPS.map(group => {
                const Icon = group.icon;
                const isOpenGroup = expanded === group.id;
                const hasActive = group.items.some(item => item.id === active);
                return <section key={group.id} className="sidebar-group">
                  <button type="button" aria-expanded={isOpenGroup} aria-controls={isOpenGroup ? `sidebar-group-${group.id}` : undefined}
                    onClick={() => setExpanded(isOpenGroup ? null : group.id)}
                    className={`sidebar-group-trigger ${hasActive ? "has-active" : ""}`}>
                    <Icon size={16} strokeWidth={1.9}/>
                    <span className="flex-1">{group.label}</span>
                    <ChevronDown size={14} className={`sidebar-chevron ${isOpenGroup ? "is-open" : ""}`}/>
                  </button>
                  {isOpenGroup && <div id={`sidebar-group-${group.id}`} className="sidebar-group-items">
                    {group.items.map(item => {
                      const ItemIcon = item.icon;
                      const selected = active === item.id;
                      return <button key={item.id} type="button" onClick={() => navigate(item.id)} aria-current={selected ? "page" : undefined}
                        className={`sidebar-item ${selected ? "is-active" : ""}`}>
                        <ItemIcon size={15} strokeWidth={selected ? 2.2 : 1.8}/><span>{item.label}</span>
                      </button>;
                    })}
                  </div>}
                </section>;
              })}
            </div>
          </nav>

          <div className="sidebar-footer shrink-0">
            <button type="button" onClick={() => navigate("settings")} aria-current={active === "settings" ? "page" : undefined}
              className={`sidebar-utility ${active === "settings" ? "is-active" : ""}`}><Settings size={16}/><span>Impostazioni</span></button>
            <button type="button" onClick={() => setDark(value => !value)} className="sidebar-utility" aria-label={dark ? "Passa al tema chiaro" : "Passa al tema scuro"} aria-pressed={dark}>
              {dark ? <Sun size={16}/> : <Moon size={16}/>}<span>{dark ? "Tema chiaro" : "Tema scuro"}</span>
              <span className="sidebar-theme-state">{dark ? "Scuro" : "Chiaro"}</span>
            </button>
            <div className="sidebar-private-note"><span className="sidebar-private-dot"/> Spazio personale e privato</div>
          </div>
        </div>
      </aside>
    </>
  );
}
