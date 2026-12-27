import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Download, FileText, Image as ImageIcon, Printer } from 'lucide-react';
import { Note } from '../types/memo';
import { renderStationeryPoster } from '../utils/posterExporter';
import { downloadTextFile, noteToMarkdown } from '../utils/storage';

interface ExportStudioSheetProps {
  note: Note | null;
  notebookName?: string;
  onClose: () => void;
}

export const ExportStudioSheet: React.FC<ExportStudioSheetProps> = ({
  note,
  notebookName,
  onClose,
}) => {
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!note) {
      setPosterUrl(null);
      return;
    }
    let cancelled = false;
    setRendering(true);
    renderStationeryPoster(note, notebookName)
      .then((url) => {
        if (!cancelled) {
          setPosterUrl(url);
          setRendering(false);
        }
      })
      .catch(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [note, notebookName]);

  useEffect(() => {
    if (!note) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [note, onClose]);

  const handleDownloadPoster = () => {
    if (!posterUrl || !note) return;
    const a = document.createElement('a');
    const safeTitle = (note.title || 'meowmemo-note').replace(/[\\/:*?"<>|]/g, '_').slice(0, 32);
    a.href = posterUrl;
    a.download = `${safeTitle}-手帐画报.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadMarkdown = () => {
    if (!note) return;
    const md = noteToMarkdown(note, notebookName);
    const safeTitle = (note.title || 'meowmemo-note').replace(/[\\/:*?"<>|]/g, '_').slice(0, 32);
    downloadTextFile(`${safeTitle}.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleCopyMarkdown = async () => {
    if (!note) return;
    try {
      await navigator.clipboard.writeText(noteToMarkdown(note, notebookName));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <AnimatePresence>
      {note && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={onClose}
        >
          <motion.div
            className="sheet-modal is-wide liquid-glass-heavy"
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-sheet-title"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grabber" aria-hidden="true" />
            <div className="sheet-header">
              <button type="button" className="glass-btn" onClick={onClose}>
                关闭
              </button>
              <h2 id="export-sheet-title" className="sheet-title">
                手帐画报与导出工坊
              </h2>
              <button
                type="button"
                className="btn-prominent"
                disabled={!posterUrl}
                onClick={handleDownloadPoster}
                style={{ minHeight: 32, padding: '6px 14px', fontSize: '0.82rem' }}
              >
                <Download size={14} />
                <span>保存画报 PNG</span>
              </button>
            </div>

            <div className="sheet-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Action Strip */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="btn-secondary" onClick={handleCopyMarkdown}>
                  {copied ? <Check size={15} style={{ color: 'var(--signal-success)' }} /> : <Copy size={15} />}
                  <span>{copied ? '已复制 Markdown' : '复制 Markdown'}</span>
                </button>
                <button type="button" className="btn-secondary" onClick={handleDownloadMarkdown}>
                  <FileText size={15} />
                  <span>导出 .md 文件</span>
                </button>
                <button type="button" className="btn-secondary" onClick={() => window.print()}>
                  <Printer size={15} />
                  <span>打印此页</span>
                </button>
              </div>

              {/* Poster Visual Preview */}
              <div
                style={{
                  borderRadius: 'var(--radius-lg)',
                  background: 'var(--surface-secondary)',
                  border: '1px solid var(--border-subtle)',
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: 300,
                }}
              >
                {rendering ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-secondary)', fontSize: '0.88rem' }}>
                    <ImageIcon size={18} />
                    <span>正在绘制高分辨率手帐插画卡片…</span>
                  </div>
                ) : posterUrl ? (
                  <img
                    src={posterUrl}
                    alt="手帐画报预览"
                    style={{
                      width: '100%',
                      maxWidth: 460,
                      borderRadius: 'var(--radius-md)',
                      boxShadow: 'var(--shadow-card-hover)',
                      display: 'block',
                    }}
                  />
                ) : (
                  <span style={{ color: 'var(--ink-secondary)' }}>画报生成失败，请重试。</span>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
