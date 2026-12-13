import React from 'react';
import { Download, FileText, FileSpreadsheet, Image as ImageIcon, FileArchive, Eye, Globe, Code } from 'lucide-react';
import type { GeneratedFile } from '../../types/chat';
import { saveArtifact } from '../../sandbox/workspace';
import { useAppStore } from '../../store/appStore';

interface ArtifactFileCardProps {
  file: GeneratedFile;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export const ArtifactFileCard: React.FC<ArtifactFileCardProps> = ({ file }) => {
  const { setPreviewFile, showNotification } = useAppStore();
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const handleSave = async (event: React.MouseEvent) => {
    event.stopPropagation();
    setSaving(true);
    try {
      await saveArtifact(file);
      setSaved(true);
      showNotification('Saved to browser files.');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Could not save file.');
    } finally { setSaving(false); }
  };
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  const isImage = ['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif'].includes(ext);
  const isDoc = ['doc', 'docx', 'odt'].includes(ext);
  const isSpreadsheet = ['xls', 'xlsx', 'csv', 'tsv'].includes(ext);
  const isPdf = ext === 'pdf';
  const isHtml = ['html', 'htm'].includes(ext);
  const isArchive = ['zip', 'tar', 'gz', 'rar'].includes(ext);

  const getFileMeta = () => {
    if (isDoc) {
      return {
        icon: <FileText className="w-5 h-5 text-[#f2f4f1]" />,
        badgeBg: 'bg-[#1f2422] text-[#f2f4f1] border-[#363e3b]',
        cardBorder: 'border-[#2f3533] hover:border-[#4d5551]',
        label: ext.toUpperCase() || 'DOCX'
      };
    }
    if (isSpreadsheet) {
      return {
        icon: <FileSpreadsheet className="w-5 h-5 text-[#58e6a9]" />,
        badgeBg: 'bg-[#14352a] text-[#58e6a9] border-[#45896a]',
        cardBorder: 'border-[#2f453b] hover:border-[#45896a]',
        label: ext.toUpperCase() || 'EXCEL'
      };
    }
    if (isPdf) {
      return {
        icon: <FileText className="w-5 h-5 text-[#f29ca3]" />,
        badgeBg: 'bg-[#241315] text-[#f29ca3] border-[#7a343b]',
        cardBorder: 'border-[#4a2328] hover:border-[#7a343b]',
        label: 'PDF'
      };
    }
    if (isHtml) {
      return {
        icon: <Globe className="w-5 h-5 text-[#e8bc5d]" />,
        badgeBg: 'bg-[#282218] text-[#e8bc5d] border-[#8d723f]',
        cardBorder: 'border-[#4d4129] hover:border-[#8d723f]',
        label: 'HTML'
      };
    }
    if (isImage) {
      return {
        icon: <ImageIcon className="w-5 h-5 text-[#58e6a9]" />,
        badgeBg: 'bg-[#14352a] text-[#58e6a9] border-[#45896a]',
        cardBorder: 'border-[#2f453b] hover:border-[#45896a]',
        label: ext.toUpperCase() || 'IMAGE'
      };
    }
    if (isArchive) {
      return {
        icon: <FileArchive className="w-5 h-5 text-[#e8bc5d]" />,
        badgeBg: 'bg-[#282218] text-[#e8bc5d] border-[#8d723f]',
        cardBorder: 'border-[#4d4129] hover:border-[#8d723f]',
        label: 'ARCHIVE'
      };
    }
    return {
      icon: <Code className="w-5 h-5 text-[#a2aba6]" />,
      badgeBg: 'bg-[#101211] text-[#a2aba6] border-[#2c3230]',
      cardBorder: 'border-[#2f3533] hover:border-[#4d5551]',
      label: ext.toUpperCase() || 'FILE'
    };
  };

  const meta = getFileMeta();

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const a = document.createElement('a');
    a.href = file.url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      onClick={() => setPreviewFile(file)}
      className={`my-2 rounded-xl bg-[#151817] border ${meta.cardBorder} p-3.5 transition-all duration-200 shadow-sm cursor-pointer group hover:bg-[#1a1f1d]`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Icon & File info */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-[#101211] border border-[#2c3230] shrink-0 group-hover:border-[#363e3b] transition-colors">
            {meta.icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm text-[#f2f4f1] group-hover:text-white transition-colors truncate" title={file.name}>
                {file.name}
              </span>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${meta.badgeBg}`}>
                {meta.label}
              </span>
            </div>
            <div className="text-xs text-[#7b8580] mt-0.5 font-mono tabular-nums">
              {formatBytes(file.size)}
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setPreviewFile(file)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#f2f4f1] hover:text-white bg-[#101211] hover:bg-[#1d2321] border border-[#363e3b] rounded-lg transition-colors cursor-pointer"
            title={`Preview ${file.name} in side panel`}
          >
            <Eye className="w-3.5 h-3.5 text-[#a2aba6]" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          <button type="button" onClick={handleSave} disabled={saving || saved}
            className="min-h-11 px-2 text-xs text-neutral-300 hover:text-white rounded-lg focus-visible:outline focus-visible:outline-2 disabled:opacity-50">
            {saved ? 'Saved' : saving ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#f2f4f1] bg-[#14352a] hover:bg-[#1a4436] border border-[#45896a] active:scale-98 rounded-lg transition-all shadow-sm cursor-pointer"
            title="Download file"
          >
            <Download className="w-3.5 h-3.5 text-[#58e6a9]" />
            <span>Download</span>
          </button>
        </div>
      </div>
    </div>
  );
};
