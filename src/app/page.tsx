"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCompletion } from "@ai-sdk/react";
import { UserButton, useAuth, useClerk } from "@clerk/nextjs";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import {
  Send, Sparkles, Target, Clock, Briefcase, Activity, UserCheck, AlertTriangle, X, ShieldCheck, Award
} from "lucide-react";

const MODELS = [
  { id: "google", name: "Gemini 3.5 Flash", provider: "Google", available: true },
  { id: "openai", name: "GPT-4o Mini", provider: "OpenAI", available: false },
  { id: "google-pro", name: "Gemini 3.1 Pro", provider: "Premium", available: true }
];

export default function Home() {
  const [selectedModel, setSelectedModel] = useState("google");
  const [jobDescription, setJobDescription] = useState("");
  const [showUnavailablePopup, setShowUnavailablePopup] = useState(false);
  const [unavailableModelName, setUnavailableModelName] = useState("");
  
  // Triage state
  const [triage, setTriage] = useState<{
    fitToLane: number;
    scopeClarity: number;
    budgetTiming: number;
    trustSignals: number;
    proofProximity: number;
    totalScore: number;
    priority: 'P1' | 'P2' | 'reject';
  } | null>(null);
  const [isTriageLoading, setIsTriageLoading] = useState(false);
  const { isSignedIn, userId } = useAuth();
  const clerk = useClerk();

  // Stats state
  const [proposalsSent, setProposalsSent] = useState(0);

  useEffect(() => {
    const fetchStats = async () => {
      if (!userId) {
        setProposalsSent(0);
        return;
      }
      const { count } = await supabase
        .from('proposals')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      if (count !== null) setProposalsSent(count);
    };
    fetchStats();
  }, [userId]);

  const { completion, complete, isLoading, setCompletion: setCompletionStr } = useCompletion({
    api: '/api/generate',
    body: { model: selectedModel },
    onError: (err) => {
      if (err.message.toLowerCase().includes("sign in")) {
        toast.error("Please sign in to continue.");
        clerk.openSignIn();
      } else {
        toast.error("AI Error: " + err.message);
      }
    },
    onFinish: async (prompt, result) => {
      if (!result || result.trim() === "") return; // Avoid saving empty results on error

      // Saqlash endi serverda /api/generate ichida amalga oshadi (service role key bilan).
      setProposalsSent(prev => prev + 1);
      toast.success("Proposal ready and saved to database!");

      // Proposal tugagach, triage-ni ishga tushir (ketma-ket)
      runTriage();
    }
  });

  const runTriage = async () => {
    setIsTriageLoading(true);
    try {
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: jobDescription, model: selectedModel })
      });
      const data = await res.json();
      if (!data.error) {
        setTriage(data);
        toast.success("Triage analysis complete!");
      } else {
        toast.error("Triage Error: " + data.error);
      }
    } catch (err) {
      toast.error("Triage Error: " + (err instanceof Error ? err.message : "Unknown error"));
    } finally {
      setIsTriageLoading(false);
    }
  };

  const handleModelSelect = (modelId: string, modelName: string, available: boolean) => {
    if (!available) {
      setUnavailableModelName(modelName);
      setShowUnavailablePopup(true);
      return;
    }
    setSelectedModel(modelId);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobDescription || isLoading) return;

    if (!isSignedIn) {
      toast.error("Please sign up to generate your first proposal.");
      clerk.openSignUp();
      return;
    }

    setCompletionStr("");
    setTriage(null);

    // Faqat proposal ishga tushadi. Triage onFinish ichida ketma-ket ishga tushadi.
    complete(jobDescription);
  };

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto flex flex-col gap-8">
      {/* Unavailable Model Popup */}
      <AnimatePresence>
        {showUnavailablePopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowUnavailablePopup(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", bounce: 0.25, duration: 0.4 }}
              className="bg-[var(--surface)] border border-[var(--surface-border)] rounded-2xl p-6 max-w-sm mx-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="bg-amber-500/15 p-2.5 rounded-xl">
                  <AlertTriangle className="w-6 h-6 text-amber-500" />
                </div>
                <button
                  onClick={() => setShowUnavailablePopup(false)}
                  className="p-1 rounded-lg hover:bg-[var(--background)] transition-colors opacity-60 hover:opacity-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <h3 className="text-lg font-semibold mb-2">Model Unavailable</h3>
              <p className="text-sm opacity-70 leading-relaxed">
                <span className="font-medium text-amber-500">{unavailableModelName}</span> is currently unavailable. 
                Please select a different AI model to generate your proposal.
              </p>
              <button
                onClick={() => setShowUnavailablePopup(false)}
                className="w-full mt-5 py-2.5 px-4 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-xl text-sm font-medium hover:opacity-90 transition-opacity"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navbar */}
      <header className="flex justify-between items-center py-4 border-b border-[var(--surface-border)]">
        <div className="flex items-center gap-3">
          <div className="bg-[var(--primary)] text-[var(--primary-foreground)] p-2 rounded-xl shadow-lg shadow-blue-500/20">
            <Target className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">NavisCraft</h1>
        </div>
        <div className="flex items-center gap-4">
          {isSignedIn ? (
            <span className="text-sm font-medium bg-[var(--surface)] px-4 py-2 rounded-full border border-[var(--surface-border)] hidden sm:block">
              Pro Plan Active
            </span>
          ) : (
            <button
              onClick={() => clerk.openSignUp()}
              className="text-sm font-medium bg-[var(--primary)] text-[var(--primary-foreground)] px-4 py-2 rounded-full hidden sm:block hover:opacity-90 transition-opacity"
            >
              Sign up to get started
            </button>
          )}
          {isSignedIn ? (
            <UserButton />
          ) : (
            <button onClick={() => clerk.openSignIn()} className="bg-[var(--primary)] text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors">
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main Bento Grid */}
      <main className="bento-grid">
        
        {/* Left Column: Generator Form */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bento-item md:col-span-2 row-span-2 flex flex-col gap-6"
        >
          <div>
            <h2 className="text-xl font-semibold flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-[var(--primary)]" />
              New Proposal
            </h2>
            <p className="text-sm opacity-70">Select your preferred AI model and paste the job description.</p>
          </div>

          <form onSubmit={handleGenerate} className="flex flex-col gap-4 flex-1">
            {/* Model Selector */}
            <div className="flex items-center gap-2 mb-2 flex-wrap pb-2">
              {MODELS.map((model) => (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => handleModelSelect(model.id, model.name, model.available)}
                  className={`relative px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
                    !model.available
                      ? 'bg-[var(--background)] text-foreground/40 border-[var(--surface-border)] opacity-50 cursor-not-allowed line-through'
                      : selectedModel === model.id 
                        ? 'text-[var(--primary-foreground)] border-transparent' 
                        : 'bg-[var(--background)] text-foreground/80 border-[var(--surface-border)] hover:bg-[var(--surface)]'
                  }`}
                >
                  {selectedModel === model.id && model.available && (
                    <motion.div
                      layoutId="active-model-tab"
                      className="absolute inset-0 bg-[var(--primary)] rounded-full shadow-md shadow-blue-500/20"
                      initial={false}
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                  <span className="relative z-10">
                    <span className="opacity-70 mr-1">{model.provider}:</span> {model.name}
                  </span>
                </button>
              ))}
            </div>

            <textarea
              className={`w-full p-4 rounded-xl border border-[var(--surface-border)] bg-[var(--background)] text-optimal focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all resize-none ${completion ? 'min-h-[120px]' : 'flex-1 min-h-[250px]'}`}
              placeholder="Paste the Upwork job description here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />

            {/* Generated Proposal Output */}
            {isLoading && !completion && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--surface-border)] shadow-sm flex items-center justify-center min-h-[200px]"
              >
                <div className="flex flex-col items-center gap-4 opacity-60">
                  <Activity className="w-8 h-8 animate-spin text-[var(--primary)]" />
                  <p className="text-sm font-medium animate-pulse">Analyzing description and generating proposal...</p>
                </div>
              </motion.div>
            )}

            {completion && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="p-6 rounded-2xl bg-[var(--surface)] border border-[var(--surface-border)] shadow-sm"
              >
                <div className="prose prose-sm md:prose-base dark:prose-invert max-w-none whitespace-pre-wrap font-sans">
                  {completion}
                </div>
              </motion.div>
            )}

            {/* Error state is now handled by toast */}
            <button 
              type="submit" 
              disabled={!jobDescription || isLoading}
              className="w-full py-3.5 px-6 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-xl font-medium flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
            >
              {isLoading ? (
                <motion.div 
                  animate={{ rotate: 360 }} 
                  transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                >
                  <Activity className="w-5 h-5" />
                </motion.div>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  Generate Proposal
                </>
              )}
            </button>
          </form>
        </motion.div>

        {/* Right Column Top: Triage Score */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="bento-item flex flex-col justify-between relative overflow-hidden"
        >
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-green-500/10 rounded-full blur-2xl"></div>
          <div>
            <h3 className="text-sm font-medium opacity-70 uppercase tracking-wider mb-2 flex items-center justify-between">
              ICP Triage Score
              {isTriageLoading && <Activity className="w-4 h-4 animate-spin opacity-50" />}
            </h3>
            <div className="flex items-baseline gap-1">
              <span className={`text-6xl font-bold tracking-tighter ${
                triage
                  ? triage.priority === 'P1' ? 'text-green-500' : triage.priority === 'P2' ? 'text-amber-500' : 'text-red-500'
                  : 'text-green-500'
              }`}>
                {triage ? triage.totalScore : "--"}
              </span>
              <span className="text-xl font-medium opacity-50">/100</span>
            </div>
            <p className="text-xs opacity-60 mt-1">
              {isTriageLoading
                ? "Analyzing job quality..."
                : triage
                  ? triage.priority === 'P1'
                    ? "P1 — Ideal client, pitch now"
                    : triage.priority === 'P2'
                      ? "P2 — Good, clarify a few things"
                      : "Reject — poor fit, skip this one"
                  : "Waiting for job description..."}
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-3">
            <div className="flex justify-between items-center text-sm border-b border-[var(--surface-border)] pb-2">
              <span className="flex items-center gap-2"><Target className="w-4 h-4 text-[var(--primary)]" /> Fit to Lane</span>
              <span className="font-semibold">{triage ? triage.fitToLane : "--"}/20</span>
            </div>
            <div className="flex justify-between items-center text-sm border-b border-[var(--surface-border)] pb-2">
              <span className="flex items-center gap-2"><Briefcase className="w-4 h-4 text-[var(--primary)]" /> Scope Clarity</span>
              <span className="font-semibold">{triage ? triage.scopeClarity : "--"}/20</span>
            </div>
            <div className="flex justify-between items-center text-sm border-b border-[var(--surface-border)] pb-2">
              <span className="flex items-center gap-2"><Clock className="w-4 h-4 text-[var(--primary)]" /> Budget & Timing</span>
              <span className="font-semibold">{triage ? triage.budgetTiming : "--"}/20</span>
            </div>
            <div className="flex justify-between items-center text-sm border-b border-[var(--surface-border)] pb-2">
              <span className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[var(--primary)]" /> Trust Signals</span>
              <span className="font-semibold">{triage ? triage.trustSignals : "--"}/20</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="flex items-center gap-2"><Award className="w-4 h-4 text-[var(--primary)]" /> Proof Proximity</span>
              <span className="font-semibold">{triage ? triage.proofProximity : "--"}/20</span>
            </div>
          </div>
        </motion.div>

        {/* Right Column Bottom: Recent Stats */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="bento-item flex flex-col gap-4 justify-between"
        >
          <h3 className="text-sm font-medium opacity-70 uppercase tracking-wider">Quick Stats</h3>
          {isSignedIn ? (
            <>
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div className="bg-[var(--background)] rounded-xl p-4 border border-[var(--surface-border)] text-center">
                  <div className="text-3xl font-bold mb-1">{proposalsSent}</div>
                  <div className="text-xs opacity-60">Your Proposals</div>
                </div>
                <div className="bg-[var(--background)] rounded-xl p-4 border border-[var(--surface-border)] text-center">
                  <div className="text-3xl font-bold mb-1 text-[var(--primary)]">--</div>
                  <div className="text-xs opacity-60">Win Rate (soon)</div>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between p-3 bg-blue-500/10 rounded-xl border border-blue-500/20">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-blue-500" />
                  <span className="text-sm font-medium text-blue-600 dark:text-blue-400">PAS/AIDA active</span>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center py-4">
              <UserCheck className="w-8 h-8 text-[var(--primary)] opacity-60" />
              <p className="text-sm opacity-70">Sign up to track your proposals and win rate.</p>
              <button
                onClick={() => clerk.openSignUp()}
                className="px-4 py-2 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
              >
                Get Started
              </button>
            </div>
          )}
        </motion.div>

      </main>
    </div>
  );
}
