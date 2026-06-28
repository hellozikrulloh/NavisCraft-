"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useCompletion } from "@ai-sdk/react";
import { UserButton, useAuth, useClerk } from "@clerk/nextjs";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { 
  Send, Sparkles, Target, Clock, Briefcase, CheckCircle2, Activity, UserCheck
} from "lucide-react";

const MODELS = [
  { id: "google", name: "Gemini 3.5 Flash", provider: "Google" },
  { id: "openai", name: "GPT-4o Mini", provider: "OpenAI" },
  { id: "google-pro", name: "Gemini 3.5 Pro", provider: "Premium" }
];

export default function Home() {
  const [selectedModel, setSelectedModel] = useState("google");
  const [jobDescription, setJobDescription] = useState("");
  
  // Triage state
  const [triage, setTriage] = useState<{ scopeAccuracy: number; techStackMatch: number; budgetTime: number; totalScore: number } | null>(null);
  const [isTriageLoading, setIsTriageLoading] = useState(false);
  const { isSignedIn, userId } = useAuth();
  const clerk = useClerk();
  const [freeTrials, setFreeTrials] = useState(0);

  // Stats state
  const [proposalsSent, setProposalsSent] = useState(0);

  useEffect(() => {
    const fetchStats = async () => {
      const { count } = await supabase
        .from('proposals')
        .select('*', { count: 'exact', head: true });
      if (count !== null) setProposalsSent(count);
    };
    fetchStats();
    
    const trials = localStorage.getItem("free_trials_used");
    if (trials) setFreeTrials(parseInt(trials, 10));
  }, []);
  
  const { completion, complete, isLoading, setCompletion: setCompletionStr } = useCompletion({
    api: '/api/generate',
    body: { model: selectedModel },
    onError: (err) => {
      toast.error("AI Error: " + err.message);
    },
    onFinish: async (prompt, result) => {
      if (!result || result.trim() === "") return; // Avoid saving empty results on error

      // Baza (Supabase) ga saqlash
      await supabase.from('proposals').insert({
        user_id: userId || 'guest',
        model_used: selectedModel,
        job_description: jobDescription,
        proposal_text: result
      });
      setProposalsSent(prev => prev + 1);
      toast.success("Proposal ready and saved to database!");
    }
  });

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobDescription || isLoading) return;
    
    if (!isSignedIn) {
      if (freeTrials >= 3) {
        toast.error("We are glad you are enjoying our service! Please sign up to continue.");
        clerk.openSignUp();
        return;
      }
      const newTrials = freeTrials + 1;
      setFreeTrials(newTrials);
      localStorage.setItem("free_trials_used", newTrials.toString());
    }

    setCompletionStr("");
    setTriage(null);
    setIsTriageLoading(true);
    fetch('/api/triage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: jobDescription, model: selectedModel })
    })
      .then(res => res.json())
      .then(data => {
        if (!data.error) {
          setTriage(data);
          toast.success("Triage analysis complete!");
        } else {
          toast.error("Triage Error: " + data.error);
        }
      })
      .catch(err => toast.error("Triage Error: " + err.message))
      .finally(() => setIsTriageLoading(false));

    // Run Proposal Generation Stream
    complete(jobDescription);
  };

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto flex flex-col gap-8">
      {/* Navbar */}
      <header className="flex justify-between items-center py-4 border-b border-[var(--surface-border)]">
        <div className="flex items-center gap-3">
          <div className="bg-[var(--primary)] text-[var(--primary-foreground)] p-2 rounded-xl shadow-lg shadow-blue-500/20">
            <Target className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">NavisCraft</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium bg-[var(--surface)] px-4 py-2 rounded-full border border-[var(--surface-border)] hidden sm:block">
            {isSignedIn ? "Pro Plan Active" : `Free Trial: ${3 - freeTrials} left`}
          </span>
          {isSignedIn ? (
            <UserButton afterSignOutUrl="/" />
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
                  onClick={() => setSelectedModel(model.id)}
                  className={`relative px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
                    selectedModel === model.id 
                      ? 'text-[var(--primary-foreground)] border-transparent' 
                      : 'bg-[var(--background)] text-foreground/80 border-[var(--surface-border)] hover:bg-[var(--surface)]'
                  }`}
                >
                  {selectedModel === model.id && (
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
              <span className="text-6xl font-bold text-green-500 tracking-tighter">
                {triage ? triage.totalScore : "--"}
              </span>
              <span className="text-xl font-medium opacity-50">/100</span>
            </div>
            <p className="text-xs opacity-60 mt-1">
              {triage ? (triage.totalScore >= 70 ? "High probability of success" : "Low probability") : "Waiting for job description..."}
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-3">
            <div className="flex justify-between items-center text-sm border-b border-[var(--surface-border)] pb-2">
              <span className="flex items-center gap-2"><Briefcase className="w-4 h-4 text-[var(--primary)]" /> Scope Accuracy</span>
              <span className="font-semibold">{triage ? triage.scopeAccuracy : "--"}/20</span>
            </div>
            <div className="flex justify-between items-center text-sm border-b border-[var(--surface-border)] pb-2">
              <span className="flex items-center gap-2"><Target className="w-4 h-4 text-[var(--primary)]" /> Tech Stack Match</span>
              <span className="font-semibold">{triage ? triage.techStackMatch : "--"}/20</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="flex items-center gap-2"><Clock className="w-4 h-4 text-[var(--primary)]" /> Budget & Time</span>
              <span className="font-semibold">{triage ? triage.budgetTime : "--"}/20</span>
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
          <div className="grid grid-cols-2 gap-4 mt-2">
            <div className="bg-[var(--background)] rounded-xl p-4 border border-[var(--surface-border)] text-center">
              <div className="text-3xl font-bold mb-1">{proposalsSent}</div>
              <div className="text-xs opacity-60">Proposals Sent</div>
            </div>
            <div className="bg-[var(--background)] rounded-xl p-4 border border-[var(--surface-border)] text-center">
              <div className="text-3xl font-bold mb-1 text-[var(--primary)]">18%</div>
              <div className="text-xs opacity-60">Conversion Rate</div>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between p-3 bg-blue-500/10 rounded-xl border border-blue-500/20">
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-blue-500" />
              <span className="text-sm font-medium text-blue-600 dark:text-blue-400">PAS/AIDA active</span>
            </div>
          </div>
        </motion.div>

      </main>
    </div>
  );
}
