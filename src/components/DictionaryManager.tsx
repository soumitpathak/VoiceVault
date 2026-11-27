import { useMemo, useState } from 'react';
import { Pencil, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { CLINIC_CATEGORIES, FIELD_CATEGORIES } from '../data/seedData';
import {
  DictionaryCategory,
  DictionaryTerm,
  TeamSnippet,
  WorkspaceMode,
} from '../types/voicevault';

interface DictionaryManagerProps {
  activeMode: WorkspaceMode;
  terms: DictionaryTerm[];
  snippets: TeamSnippet[];
  onAddTerm: (input: {
    canonical: string;
    category: DictionaryCategory;
    mode: WorkspaceMode;
    aliases: string[];
  }) => Promise<void>;
  onUpdateTerm: (
    termId: string,
    input: {
      canonical: string;
      category: DictionaryCategory;
      mode: WorkspaceMode;
      aliases: string[];
    }
  ) => Promise<void>;
  onDeleteTerm: (termId: string) => Promise<void>;
  onAddSnippet: (input: {
    trigger: string;
    expansion: string;
    mode: WorkspaceMode;
    category: string;
  }) => Promise<void>;
  onUpdateSnippet: (
    snippetId: string,
    input: {
      trigger: string;
      expansion: string;
      mode: WorkspaceMode;
      category: string;
    }
  ) => Promise<void>;
  onDeleteSnippet: (snippetId: string) => Promise<void>;
  onRestoreDefaults: () => Promise<void>;
  onToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function DictionaryManager({
  activeMode,
  terms,
  snippets,
  onAddTerm,
  onUpdateTerm,
  onDeleteTerm,
  onAddSnippet,
  onUpdateSnippet,
  onDeleteSnippet,
  onRestoreDefaults,
  onToast,
}: DictionaryManagerProps) {
  const [subTab, setSubTab] = useState<'terms' | 'snippets'>('terms');
  const [modeFilter, setModeFilter] = useState<'all' | WorkspaceMode>('all');
  const [search, setSearch] = useState('');

  // Term editor state
  const [showTermForm, setShowTermForm] = useState(false);
  const [editingTermId, setEditingTermId] = useState<string | null>(null);
  const [termCanonical, setTermCanonical] = useState('');
  const [termMode, setTermMode] = useState<WorkspaceMode>(activeMode);
  const [termCategory, setTermCategory] = useState<DictionaryCategory>(
    activeMode === 'clinic' ? 'Medication' : 'Warehouse Zone'
  );
  const [termAliasesInput, setTermAliasesInput] = useState('');
  const [isSubmittingTerm, setIsSubmittingTerm] = useState(false);

  // Snippet editor state
  const [showSnippetForm, setShowSnippetForm] = useState(false);
  const [editingSnippetId, setEditingSnippetId] = useState<string | null>(null);
  const [snippetTrigger, setSnippetTrigger] = useState('');
  const [snippetMode, setSnippetMode] = useState<WorkspaceMode>(activeMode);
  const [snippetCategory, setSnippetCategory] = useState('Clinical Protocol');
  const [snippetExpansion, setSnippetExpansion] = useState('');
  const [isSubmittingSnippet, setIsSubmittingSnippet] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const filteredTerms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return terms.filter((t) => {
      if (modeFilter !== 'all' && t.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        t.canonical.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [terms, modeFilter, search]);

  const filteredSnippets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snippets.filter((s) => {
      if (modeFilter !== 'all' && s.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        s.trigger.toLowerCase().includes(q) ||
        s.expansion.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [snippets, modeFilter, search]);

  const openNewTerm = () => {
    setEditingTermId(null);
    setTermCanonical('');
    setTermMode(activeMode);
    setTermCategory(activeMode === 'clinic' ? 'Medication' : 'Warehouse Zone');
    setTermAliasesInput('');
    setShowTermForm(true);
  };

  const openEditTerm = (term: DictionaryTerm) => {
    setEditingTermId(term.id);
    setTermCanonical(term.canonical);
    setTermMode(term.mode);
    setTermCategory(term.category);
    setTermAliasesInput(term.aliases.join(', '));
    setShowTermForm(true);
  };

  const handleSaveTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    const aliases = termAliasesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!termCanonical.trim() || aliases.length === 0) {
      onToast('Provide both a canonical term and at least one comma-separated spoken alias.', 'error');
      return;
    }

    setIsSubmittingTerm(true);
    try {
      const payload = {
        canonical: termCanonical.trim(),
        category: termCategory,
        mode: termMode,
        aliases,
      };
      if (editingTermId) {
        await onUpdateTerm(editingTermId, payload);
        onToast('Dictionary term updated.', 'success');
      } else {
        await onAddTerm(payload);
        onToast('Dictionary term added to your library.', 'success');
      }
      setShowTermForm(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save dictionary term.', 'error');
    } finally {
      setIsSubmittingTerm(false);
    }
  };

  const openNewSnippet = () => {
    setEditingSnippetId(null);
    setSnippetTrigger('');
    setSnippetMode(activeMode);
    setSnippetCategory(activeMode === 'clinic' ? 'Clinical Protocol' : 'Shift Checklist');
    setSnippetExpansion('');
    setShowSnippetForm(true);
  };

  const openEditSnippet = (snippet: TeamSnippet) => {
    setEditingSnippetId(snippet.id);
    setSnippetTrigger(snippet.trigger);
    setSnippetMode(snippet.mode);
    setSnippetCategory(snippet.category);
    setSnippetExpansion(snippet.expansion);
    setShowSnippetForm(true);
  };

  const handleSaveSnippet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snippetTrigger.trim() || !snippetExpansion.trim()) {
      onToast('Provide both a spoken trigger phrase and expanded text.', 'error');
      return;
    }

    setIsSubmittingSnippet(true);
    try {
      const payload = {
        trigger: snippetTrigger.trim(),
        expansion: snippetExpansion.trim(),
        mode: snippetMode,
        category: snippetCategory.trim() || 'Protocol',
      };
      if (editingSnippetId) {
        await onUpdateSnippet(editingSnippetId, payload);
        onToast('Reusable snippet updated.', 'success');
      } else {
        await onAddSnippet(payload);
        onToast('Reusable snippet added.', 'success');
      }
      setShowSnippetForm(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save snippet.', 'error');
    } finally {
      setIsSubmittingSnippet(false);
    }
  };

  const handleRestore = async () => {
    setIsRestoring(true);
    try {
      await onRestoreDefaults();
      onToast('Default Indian clinic and field ops terms restored.', 'success');
    } catch {
      onToast('Unable to restore default dictionary entries.', 'error');
    } finally {
      setIsRestoring(false);
    }
  };

  const availableCategories = termMode === 'clinic' ? CLINIC_CATEGORIES : FIELD_CATEGORIES;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('terms')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'terms'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Domain Terms ({terms.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('snippets')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'snippets'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Reusable Snippets ({snippets.length})
            </button>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(['all', 'clinic', 'field'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  modeFilter === m
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m === 'all' ? 'All Modes' : m === 'clinic' ? 'Clinic' : 'Field Ops'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search terms or aliases..."
              className="pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 w-52"
            />
          </div>
          <button
            type="button"
            onClick={handleRestore}
            disabled={isRestoring}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isRestoring ? 'Restoring...' : 'Restore Seed Terms'}
          </button>
          <button
            type="button"
            onClick={subTab === 'terms' ? openNewTerm : openNewSnippet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {subTab === 'terms' ? 'Add Term' : 'Add Snippet'}
          </button>
        </div>
      </div>

      {/* Add / Edit Term Form */}
      {showTermForm && subTab === 'terms' && (
        <form
          onSubmit={handleSaveTerm}
          className="bg-white border border-slate-300 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {editingTermId ? 'Edit Dictionary Term' : 'Add Shared Dictionary Term'}
            </h3>
            <button
              type="button"
              onClick={() => setShowTermForm(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Canonical Term
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={termCanonical}
                onChange={(e) => setTermCanonical(e.target.value)}
                placeholder="e.g. Dengue NS1 Antigen or SKU-WH-902"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Workspace Mode
              </label>
              <select
                value={termMode}
                onChange={(e) => {
                  const next = e.target.value as WorkspaceMode;
                  setTermMode(next);
                  setTermCategory(next === 'clinic' ? 'Medication' : 'Warehouse Zone');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
              >
                <option value="clinic">Private Outpatient Clinic</option>
                <option value="field">Warehouse &amp; Field Ops</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Category
              </label>
              <select
                value={termCategory}
                onChange={(e) => setTermCategory(e.target.value as DictionaryCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Spoken / Hinglish Aliases (comma-separated)
            </label>
            <input
              type="text"
              required
              value={termAliasesInput}
              onChange={(e) => setTermAliasesInput(e.target.value)}
              placeholder="e.g. dengue test, ns1, ns1 test"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowTermForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingTerm}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {isSubmittingTerm ? 'Saving...' : editingTermId ? 'Update Term' : 'Save Term'}
            </button>
          </div>
        </form>
      )}

      {/* Add / Edit Snippet Form */}
      {showSnippetForm && subTab === 'snippets' && (
        <form
          onSubmit={handleSaveSnippet}
          className="bg-white border border-slate-300 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {editingSnippetId ? 'Edit Reusable Snippet' : 'Add Reusable Team Snippet'}
            </h3>
            <button
              type="button"
              onClick={() => setShowSnippetForm(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Spoken Trigger Phrase
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={snippetTrigger}
                onChange={(e) => setSnippetTrigger(e.target.value)}
                placeholder="e.g. viral protocol"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Workspace Mode
              </label>
              <select
                value={snippetMode}
                onChange={(e) => setSnippetMode(e.target.value as WorkspaceMode)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
              >
                <option value="clinic">Private Outpatient Clinic</option>
                <option value="field">Warehouse &amp; Field Ops</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Category
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={snippetCategory}
                onChange={(e) => setSnippetCategory(e.target.value)}
                placeholder="e.g. Clinical Protocol or Shift Checklist"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Expanded Standard Text
            </label>
            <textarea
              required
              rows={3}
              maxLength={800}
              value={snippetExpansion}
              onChange={(e) => setSnippetExpansion(e.target.value)}
              placeholder="Standard instructions or checklist that replaces the trigger phrase..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowSnippetForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingSnippet}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {isSubmittingSnippet ? 'Saving...' : editingSnippetId ? 'Update Snippet' : 'Save Snippet'}
            </button>
          </div>
        </form>
      )}

      {/* Terms Table */}
      {subTab === 'terms' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredTerms.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900">No matching dictionary terms</p>
              <p className="mt-1 text-xs text-slate-500">
                Add a custom term or adjust your search filter.
              </p>
              <button
                type="button"
                onClick={openNewTerm}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Add First Term
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="py-3 px-5 font-medium">Canonical Term</th>
                    <th className="py-3 px-4 font-medium">Mode / Category</th>
                    <th className="py-3 px-4 font-medium">Spoken &amp; Hinglish Aliases</th>
                    <th className="py-3 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredTerms.map((term) => (
                    <tr key={term.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 font-medium text-slate-900 whitespace-nowrap">
                        {term.canonical}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        <span className={term.mode === 'clinic' ? 'text-teal-700 font-medium' : 'text-amber-700 font-medium'}>
                          {term.mode === 'clinic' ? 'Clinic' : 'Field Ops'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{term.category}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                        {term.aliases.join(', ')}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openEditTerm(term)}
                            className="text-slate-500 hover:text-slate-900 cursor-pointer"
                            aria-label={`Edit ${term.canonical}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteTerm(term.id);
                              onToast(`Deleted "${term.canonical}".`, 'info');
                            }}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                            aria-label={`Delete ${term.canonical}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Snippets List */
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {filteredSnippets.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900">No matching reusable snippets</p>
              <p className="mt-1 text-xs text-slate-500">
                Create a spoken trigger phrase to expand common protocols or shift checklists.
              </p>
              <button
                type="button"
                onClick={openNewSnippet}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Add Snippet
              </button>
            </div>
          ) : (
            filteredSnippets.map((snippet) => (
              <div
                key={snippet.id}
                className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900">
                      &ldquo;{snippet.trigger}&rdquo;
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={
                        snippet.mode === 'clinic'
                          ? 'text-teal-700 font-medium'
                          : 'text-amber-700 font-medium'
                      }
                    >
                      {snippet.mode === 'clinic' ? 'Clinic' : 'Field Ops'}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-500">{snippet.category}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{snippet.expansion}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditSnippet(snippet)}
                    className="text-slate-500 hover:text-slate-900 cursor-pointer"
                    aria-label={`Edit ${snippet.trigger}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteSnippet(snippet.id);
                      onToast(`Deleted snippet "${snippet.trigger}".`, 'info');
                    }}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label={`Delete ${snippet.trigger}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
