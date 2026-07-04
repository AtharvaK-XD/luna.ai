import { useState } from 'react';
import { Shield, Cpu, Sparkles, Sliders, ArrowRight } from 'lucide-react';

interface OnboardingProps {
  onComplete: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [slide, setSlide] = useState(0);

  const slides = [
    {
      title: 'Meet Luna',
      subtitle: 'Your Privacy-First Local AI Desktop Assistant',
      desc: 'Luna lives directly on your computer, combining private conversational intelligence with safe operating system automation.',
      icon: Sparkles,
      color: '#6366f1'
    },
    {
      title: '100% Local Inference',
      subtitle: 'Your Data Never Leaves Your Device',
      desc: 'Luna can run completely offline using open-source models like Llama, Gemma, or Phi. No cloud tracking. No data leaks.',
      icon: Cpu,
      color: '#10b981'
    },
    {
      title: 'Intelligent OS Automation',
      subtitle: 'Control Your Workspace Safely',
      desc: 'Ask Luna to draft emails, summarize documents, organize files, and run applications. Every action requires your permission first.',
      icon: Shield,
      color: '#f59e0b'
    }
  ];

  const current = slides[slide];
  const Icon = current.icon;

  const next = () => {
    if (slide < slides.length - 1) {
      setSlide(slide + 1);
    } else {
      onComplete();
    }
  };

  return (
    <div className="flex-center" style={{
      height: '100vh',
      width: '100vw',
      background: 'linear-gradient(135deg, #090a10 0%, #121324 100%)',
      padding: '20px'
    }}>
      <div className="glass-container" style={{
        width: '100%',
        maxWidth: '560px',
        padding: '48px 40px',
        textAlign: 'center',
        boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: '480px'
      }}>
        {/* Progress indicator */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
          {slides.map((_, idx) => (
            <div
              key={idx}
              style={{
                width: '32px',
                height: '4px',
                borderRadius: '2px',
                background: idx === slide ? 'var(--accent)' : 'rgba(255,255,255,0.1)',
                transition: 'background 0.3s ease'
              }}
            ></div>
          ))}
        </div>

        {/* Floating animated icon */}
        <div style={{
          width: '96px',
          height: '96px',
          borderRadius: '24px',
          background: `rgba(${slide === 0 ? '99,102,241' : slide === 1 ? '16,185,129' : '245,158,11'}, 0.1)`,
          border: `1px solid ${current.color}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: current.color,
          boxShadow: `0 10px 30px rgba(${slide === 0 ? '99,102,241' : slide === 1 ? '16,185,129' : '245,158,11'}, 0.25)`,
          marginBottom: '32px',
          animation: 'float 4s ease-in-out infinite'
        }}>
          <Icon size={44} />
        </div>

        {/* Content */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h1 className="font-title" style={{ fontSize: '32px', color: '#fff' }}>{current.title}</h1>
          <h3 style={{ fontSize: '16px', color: current.color, fontWeight: 500 }}>{current.subtitle}</h3>
          <p style={{ fontSize: '14px', color: 'var(--text-muted)', lineHeight: '1.6', marginTop: '8px', maxWidth: '440px' }}>
            {current.desc}
          </p>
        </div>

        {/* Button */}
        <button
          onClick={next}
          className="btn-accent"
          style={{
            marginTop: '40px',
            width: '100%',
            justifyContent: 'center',
            padding: '14px',
            fontSize: '15px',
            background: current.color,
            boxShadow: `0 4px 14px rgba(${slide === 0 ? '99,102,241' : slide === 1 ? '16,185,129' : '245,158,11'}, 0.4)`
          }}
        >
          {slide === slides.length - 1 ? 'Get Started' : 'Continue'}
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
