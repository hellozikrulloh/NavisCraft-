"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Send, 
  Sparkles, 
  Target, 
  Clock, 
  Briefcase, 
  CheckCircle2, 
  Activity,
  UserCheck
} from "lucide-react";

export default function Home() {
  const [jobDescription, setJobDescription] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    // Mock simulation
    setTimeout(() => setIsGenerating(false), 2000);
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
            Pro Plan Active
          </span>
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-500 shadow-inner"></div>
        </div>
      </header>

      {/* Main Bento Grid */}
      <main className="bento-grid">
        
        {/* Left Column: Generator Form (Takes 2 columns on wide screens) */}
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
            <p className="text-sm opacity-70">Paste the Upwork job description below to generate a highly converting proposal.</p>
          </div>

          <form onSubmit={handleGenerate} className="flex flex-col gap-4 flex-1">
            <textarea
              className="w-full flex-1 min-h-[250px] p-4 rounded-xl border border-[var(--surface-border)] bg-[var(--background)] text-optimal focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all resize-none"
              placeholder="We are looking for a senior frontend developer..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
            <button 
              type="submit" 
              disabled={!jobDescription || isGenerating}
              className="w-full py-3.5 px-6 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-xl font-medium flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
            >
              {isGenerating ? (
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
            <h3 className="text-sm font-medium opacity-70 uppercase tracking-wider mb-2">ICP Triage Score</h3>
            <div className="flex items-baseline gap-1">
              <span className="text-6xl font-bold text-green-500 tracking-tighter">85</span>
              <span className="text-xl font-medium opacity-50">/100</span>
            </div>
            <p className="text-xs opacity-60 mt-1">High probability of success</p>
          </div>
          <div className="mt-6 flex flex-col gap-3">
            <div className="flex justify-between items-center text-sm border-b border-[var(--surface-border)] pb-2">
              <span className="flex items-center gap-2"><Briefcase className="w-4 h-4 text-[var(--primary)]" /> Scope Accuracy</span>
              <span className="font-semibold">18/20</span>
            </div>
            <div className="flex justify-between items-center text-sm border-b border-[var(--surface-border)] pb-2">
              <span className="flex items-center gap-2"><Target className="w-4 h-4 text-[var(--primary)]" /> Tech Stack Match</span>
              <span className="font-semibold">20/20</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="flex items-center gap-2"><Clock className="w-4 h-4 text-[var(--primary)]" /> Budget & Time</span>
              <span className="font-semibold">15/20</span>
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
              <div className="text-3xl font-bold mb-1">24</div>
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
