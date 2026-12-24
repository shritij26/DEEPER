'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Search, Trash2, Check, X } from 'lucide-react';
import AppNav from '@/components/layout/AppNav';
import ProtectedRoute from '@/components/ui/ProtectedRoute';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import LoadingSkeleton from '@/components/ui/LoadingSkeleton';
import { apiFetch } from '@/lib/api';
import { QUESTION_CATEGORIES } from '@/lib/constants';
import { useToast } from '@/context/ToastContext';

function AdminQuestionsContent() {
  const toast = useToast();
  const [questions, setQuestions] = useState([]);
  const [unrecognized, setUnrecognized] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [prompt, setPrompt] = useState('');
  const [newCategory, setNewCategory] = useState('Animals');
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [answersText, setAnswersText] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (category) qs.set('category', category);
      qs.set('limit', '30');

      const [qData, aData] = await Promise.all([
        apiFetch(`/admin/questions?${qs.toString()}`),
        apiFetch('/admin/analytics'),
      ]);
      setQuestions(qData.items || []);
      setUnrecognized(aData.unrecognizedAnswers || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load questions.');
    } finally {
      setLoading(false);
    }
  }, [search, category, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const acceptedAnswers = answersText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [displayText, aliasesRaw] = line.split(':');
        return {
          displayText: displayText.trim(),
          aliases: aliasesRaw ? aliasesRaw.split(',').map((a) => a.trim()).filter(Boolean) : [],
        };
      });

    if (acceptedAnswers.length === 0) {
      toast.error('Enter at least one accepted answer (one per line).');
      return;
    }

    setSaving(true);
    try {
      await apiFetch('/admin/questions', {
        method: 'POST',
        body: JSON.stringify({ prompt, category: newCategory, difficulty, acceptedAnswers }),
      });
      toast.success('Question created.');
      setCreateOpen(false);
      setPrompt('');
      setAnswersText('');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to create question.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (q) => {
    try {
      await apiFetch(`/admin/questions/${q.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !q.isActive }),
      });
      toast.success(q.isActive ? 'Question deactivated.' : 'Question activated.');
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deleteQ = async (q) => {
    try {
      await apiFetch(`/admin/questions/${q.id}`, { method: 'DELETE' });
      toast.success('Question removed or deactivated.');
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const reviewEntry = async (entry, action) => {
    try {
      await apiFetch(`/admin/unrecognized/${entry.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ action, displayText: entry.rawText }),
      });
      toast.success(action === 'APPROVE' ? 'Approved and added to accepted answers.' : 'Rejected.');
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs text-dusk hover:text-warmWhite mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Admin Dashboard
          </Link>
          <h1 className="font-display text-3xl font-medium text-warmWhite">Question Bank</h1>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" /> New Question
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-mutedSpace absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder="Search prompts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg bg-white/[0.03] border border-violetGlow/20 pl-10 pr-4 py-2.5 text-sm text-warmWhite focus:outline-none focus:border-violetGlow/60"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg bg-abyss border border-violetGlow/20 px-4 py-2.5 text-sm text-warmWhite focus:outline-none"
        >
          <option value="">All Categories</option>
          {QUESTION_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Pending Unrecognized Review Queue */}
      {unrecognized.length > 0 && (
        <section className="panel-elevated rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg text-warmWhite">
            Pending Unrecognized Answers ({unrecognized.length})
          </h2>
          <div className="space-y-2.5">
            {unrecognized.map((entry) => (
              <div
                key={entry.id}
                className="panel-surface rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm text-warmWhite font-medium">
                    &ldquo;{entry.rawText}&rdquo;
                    <span className="ml-2 font-mono text-[11px] text-dusk">
                      ({entry.hitCount}x)
                    </span>
                  </p>
                  <p className="text-xs text-mutedSpace">{entry.question?.prompt}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" variant="cyan" onClick={() => reviewEntry(entry, 'APPROVE')}>
                    <Check className="w-3.5 h-3.5" /> Approve
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => reviewEntry(entry, 'REJECT')}>
                    <X className="w-3.5 h-3.5" /> Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Questions List */}
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="space-y-3">
          {questions.map((q) => (
            <div key={q.id} className="panel-surface rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
                  <span className="text-violetGlow">{q.category}</span>
                  <span className="text-mutedSpace">&middot;</span>
                  <span className="text-dusk">{q.difficulty}</span>
                  <span className="text-mutedSpace">&middot;</span>
                  <span className={q.isActive ? 'text-cyan-300' : 'text-rose-300'}>
                    {q.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="font-display text-base text-warmWhite">{q.prompt}</p>
                <p className="text-xs text-mutedSpace">
                  {q.acceptedAnswers?.length || 0} accepted answers &middot; {q._count?.submissions || 0} submissions
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="secondary" onClick={() => toggleActive(q)}>
                  {q.isActive ? 'Deactivate' : 'Activate'}
                </Button>
                <button
                  type="button"
                  onClick={() => deleteQ(q)}
                  className="p-2 rounded-lg text-mutedSpace hover:text-rose-300 hover:bg-rose-500/10 transition"
                  aria-label="Delete question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Curated Question">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            id="qPrompt"
            label="Prompt"
            placeholder="Name a musical instrument from Asia."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs uppercase tracking-[0.08em] text-dusk">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full rounded-lg bg-abyss border border-violetGlow/20 px-3 py-2.5 text-sm text-warmWhite"
              >
                {QUESTION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs uppercase tracking-[0.08em] text-dusk">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full rounded-lg bg-abyss border border-violetGlow/20 px-3 py-2.5 text-sm text-warmWhite"
              >
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs uppercase tracking-[0.08em] text-dusk">
              Accepted Answers (one per line, optional `Answer: alias1, alias2`)
            </label>
            <textarea
              rows={6}
              value={answersText}
              onChange={(e) => setAnswersText(e.target.value)}
              placeholder={'Sitar\nErhu: chinese violin\nKoto'}
              className="w-full rounded-lg bg-white/[0.03] border border-violetGlow/20 p-3 text-sm font-mono text-warmWhite focus:outline-none focus:border-violetGlow/60"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create Question</Button>
          </div>
        </form>
      </Modal>
    </main>
  );
}

export default function AdminQuestionsPage() {
  return (
    <ProtectedRoute adminOnly>
      <AppNav />
      <AdminQuestionsContent />
    </ProtectedRoute>
  );
}

