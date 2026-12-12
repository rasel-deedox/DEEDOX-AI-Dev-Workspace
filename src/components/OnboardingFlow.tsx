import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';

export interface OnboardingProfile {
  primaryFocus: string;
  aiPreference: string;
  mainGoal: string;
}

interface OnboardingFlowProps {
  isLight?: boolean;
  onComplete: (profile: OnboardingProfile) => void;
  onSkipToLogin: () => void;
}

const QUESTIONS: Array<{
  key: keyof OnboardingProfile;
  title: string;
  options: string[];
}> = [
  {
    key: 'primaryFocus',
    title: 'What best describes your primary focus?',
    options: [
      'Full-Stack Web & SaaS',
      'AI Agents & Automation',
      'Mobile / Desktop Apps',
      'Student / Learning',
    ],
  },
  {
    key: 'aiPreference',
    title: 'How do you prefer to run AI models?',
    options: [
      'DEEDOX Cloud Auto-Failover',
      'Bring My Own API Keys (BYOK)',
      'Offline Local Ollama',
    ],
  },
  {
    key: 'mainGoal',
    title: 'What is your main goal today?',
    options: [
      'Organize & Run Existing Projects',
      'Debug & Fix Errors with AI',
      'Explore Marketplace Skills',
    ],
  },
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  isLight = false,
  onComplete,
  onSkipToLogin,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<OnboardingProfile>({
    primaryFocus: '',
    aiPreference: '',
    mainGoal: '',
  });

  const currentQ = QUESTIONS[stepIdx];
  const selectedVal = answers[currentQ.key];

  const handleSelect = (option: string) => {
    const updated = { ...answers, [currentQ.key]: option };
    setAnswers(updated);
    if (stepIdx < QUESTIONS.length - 1) {
      setStepIdx(stepIdx + 1);
    } else {
      try {
        localStorage.setItem('deedox_onboarding_profile', JSON.stringify(updated));
        localStorage.setItem('deedox_welcome_seen', '1');
      } catch {}
      onComplete(updated);
    }
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center justify-between text-[11px] font-mono text-[#8A8F98]">
        <span>Setup Workspace</span>
        <span>{stepIdx + 1} / {QUESTIONS.length}</span>
      </div>

      <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className="h-full bg-indigo-400 transition-all duration-300"
          style={{ width: `${((stepIdx + 1) / QUESTIONS.length) * 100}%` }}
        />
      </div>

      <h2 className="text-base font-bold tracking-tight pt-1">{currentQ.title}</h2>

      <div className="space-y-2">
        {currentQ.options.map((opt) => {
          const active = selectedVal === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => handleSelect(opt)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium flex items-center justify-between transition-all ${
                active
                  ? 'border-indigo-400/60 bg-indigo-500/15 text-white'
                  : isLight
                  ? 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800'
                  : 'border-white/[0.08] bg-[#0C0C11] hover:bg-white/[0.05] text-[#EDEDED]'
              }`}
            >
              <span>{opt}</span>
              <ArrowRight className="w-3.5 h-3.5 opacity-60" />
            </button>
          );
        })}
      </div>

      <div className="pt-2 flex items-center justify-between text-[11px] text-[#8A8F98]">
        {stepIdx > 0 ? (
          <button type="button" onClick={() => setStepIdx(stepIdx - 1)} className="hover:underline">
            Back
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem('deedox_welcome_seen', '1');
            } catch {}
            onSkipToLogin();
          }}
          className="hover:underline text-[#D4D4D8]"
        >
          Skip to Sign In
        </button>
      </div>
    </div>
  );
};
