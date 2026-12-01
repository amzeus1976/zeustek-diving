'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Feather,
  Heart,
  LockKeyhole,
  Play,
  ShieldCheck,
  Square,
  Timer,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { AccessibleDialog } from '../accessible-dialog';
import { useRecordRefresh } from '../record-status';
import {
  listBreathPractices,
  removeBreathPractice,
  saveBreathPractice,
} from '@/lib/offline/breathwork';
import {
  DEFAULT_HOLD_SETTINGS,
  PRACTICE_NAMES,
  endHold,
  formatSeconds,
  makePractice,
  practiceSummary,
  startTimer,
  stopTimer,
  tickTimer,
  type HoldSettings,
  type Phase,
  type PracticeId,
  type PracticeRecord,
} from '@/lib/breathwork/practice';
import './breathwork.css';
import { ZeusTekIcon } from '../zeustek-icon';
import { recordNavigation } from '@/lib/editor/navigation-guard';
import {
  BREATH_WORK_ROUTES,
  type BreathWorkView,
} from '@/lib/breathwork/navigation';

const PRACTICES: {
  id: PracticeId;
  category: string;
  copy: string;
  icon: typeof Wind;
  tag: string;
}[] = [
  {
    id: 'settle',
    category: 'RELAXATION',
    copy: 'Let the day go. Find a quiet, natural rhythm without holding your breath.',
    icon: Wind,
    tag: 'A good place to start',
  },
  {
    id: 'body-scan',
    category: 'AWARENESS',
    copy: 'Soften your jaw, shoulders and body. Learn what relaxed actually feels like.',
    icon: Feather,
    tag: 'No breath holds',
  },
  {
    id: 'dry-hold',
    category: 'SUPERVISED PRACTICE',
    copy: 'Short, comfortable holds with a buddy and plenty of time to recover.',
    icon: Timer,
    tag: 'Buddy required',
  },
];
const SKILLS = [
  {
    id: 'natural',
    name: 'The art of doing less',
    category: 'BREATH AWARENESS',
    length: '2 min read',
    copy: 'Get comfortable with quiet, unforced breathing.',
    steps: [
      [
        'Find your position',
        'Lie on a mat or recline with your head and body supported. Stay on dry land, away from water and anything you could fall from.',
      ],
      [
        'Notice your breath',
        'Let your breathing find its own rhythm. You can rest one hand on your abdomen to notice its movement. There is no target depth or breathing rate.',
      ],
      [
        'Keep it ordinary',
        'Avoid repeated deep breaths, fast breathing or “cleansing” breaths. Do not try to fill or empty your lungs as much as possible.',
      ],
      [
        'Let it be enough',
        'Spend a little time simply noticing. If you feel dizzy, tingly, anxious or uncomfortable, stop the exercise and breathe normally.',
      ],
    ],
  },
  {
    id: 'release',
    name: 'Relax from head to toe',
    category: 'BODY SCAN',
    length: '3 min read',
    copy: 'Find and release the tension you don’t need.',
    steps: [
      [
        'Soften your face',
        'Continue breathing normally. Notice your forehead, jaw and tongue. Allow them to soften without clenching first.',
      ],
      [
        'Let your shoulders settle',
        'Let the mat or chair support you. Uncurl your hands and let your shoulders rest naturally.',
      ],
      [
        'Follow your attention',
        'Notice your chest, abdomen, hips and legs in turn. You are noticing tension, not forcing your muscles or stretching your breath.',
      ],
      [
        'Check in',
        'Notice how you feel. Calm, comfortable practice matters more than a number on a timer. You can finish here without doing a hold.',
      ],
    ],
  },
  {
    id: 'setup',
    name: 'Your first dry hold',
    category: 'DRY HOLD FOUNDATIONS',
    length: '3 min read',
    copy: 'Position, buddy checks and a comfortable stopping point.',
    steps: [
      [
        'Bring a trained buddy',
        'Have an attentive adult trained in breath hold safety and first aid supervise you directly. A timer cannot recognise or respond to loss of consciousness.',
      ],
      [
        'Set up on dry land',
        'Lie down or recline with support. Never practise in water, a bath, while standing, driving, walking or exercising. Avoid nose clips or anything obstructing your airway.',
      ],
      [
        'Keep the attempt gentle',
        'After normal breathing, take one comfortable, unforced breath. End the hold as soon as you need to breathe. Never force through contractions, distress or an urge to breathe.',
      ],
      [
        'Finish and recover',
        'Resume normal breathing. Your buddy stays attentive throughout recovery. Take the full recovery period and stop the session if you do not feel completely well.',
      ],
    ],
  },
  {
    id: 'recover',
    name: 'A comfortable recovery',
    category: 'RECOVERY & REFLECTION',
    length: '2 min read',
    copy: 'Finish gently, check in and learn from each session.',
    steps: [
      [
        'Breathe again',
        'End a hold at the first need to breathe, then breathe normally. Never keep holding because a countdown has time left.',
      ],
      [
        'Stay supported',
        'Keep resting on your mat or supported seat. Your trained buddy remains attentive after the hold, even if you feel fine.',
      ],
      [
        'Listen to your body',
        'Stop practice for dizziness, visual changes, tingling, confusion, chest pain or feeling faint. Persistent or serious symptoms need urgent medical help.',
      ],
      [
        'Record the feeling',
        'Write down comfort, tension and what you noticed. Choose an easier practice or speak with a qualified instructor instead of chasing a longer time.',
      ],
    ],
  },
] as const;
type Skill = (typeof SKILLS)[number];

function BreathArt({
  variant = 'natural',
  animated = false,
}: {
  variant?: string;
  animated?: boolean;
}) {
  return (
    <div
      className={`bw-illustration bw-art-${variant} ${animated ? 'is-playing' : ''}`}
    >
      <svg
        viewBox="0 0 480 245"
        aria-label={
          variant === 'release'
            ? 'Illustration of a relaxed person supported on a mat'
            : 'Illustration of gentle natural breathing while resting on dry land'
        }
      >
        <title>Supported dry practice on a mat</title>
        <defs>
          <pattern
            id={`grid-${variant}`}
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M28 0H0V28"
              fill="none"
              stroke="currentColor"
              strokeOpacity=".07"
            />
          </pattern>
        </defs>
        <rect width="480" height="245" fill={`url(#grid-${variant})`} />
        <circle
          className="bw-art-ring"
          cx="256"
          cy="115"
          r="75"
          fill="none"
          stroke="currentColor"
          strokeOpacity=".1"
        />
        <circle
          cx="256"
          cy="115"
          r="100"
          fill="none"
          stroke="currentColor"
          strokeOpacity=".06"
        />
        <path
          d="M69 185H406"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          opacity=".3"
        />
        <rect
          x="72"
          y="178"
          width="335"
          height="8"
          rx="4"
          fill="currentColor"
          opacity=".1"
        />
        <path
          d="M107 161C119 142 137 146 151 156L168 156C189 158 211 134 238 141C260 145 267 156 281 157L316 156L349 138C359 133 365 136 371 145L395 174H349L326 170L296 174L161 174L151 170L118 173Z"
          fill="var(--bw-art-body)"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M183 164L226 168L263 163"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M351 140L363 161L385 174M111 156L119 160M137 162H145"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        <circle
          className="bw-belly"
          cx="237"
          cy="145"
          r="25"
          fill="var(--bw-art-accent)"
          opacity=".18"
        />
        <circle
          className="bw-belly"
          cx="237"
          cy="145"
          r="13"
          fill="none"
          stroke="var(--bw-art-accent)"
          strokeWidth="1.5"
        />
        <path
          d="M236 106V79M231 84L236 79L241 84"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          opacity=".4"
        />
        <text
          x="236"
          y="64"
          textAnchor="middle"
          fill="currentColor"
          fontSize="10"
          letterSpacing="2"
          opacity=".65"
        >
          {variant === 'release'
            ? 'SOFTEN & SETTLE'
            : variant === 'setup'
              ? 'SUPPORTED & SUPERVISED'
              : variant === 'recover'
                ? 'REST & RECOVER'
                : 'NATURAL & UNFORCED'}
        </text>
        <path
          d="M63 211C100 197 121 224 157 211S212 197 247 211S304 224 341 211S390 198 422 211"
          fill="none"
          stroke="currentColor"
          opacity=".2"
        />
      </svg>
    </div>
  );
}

export function BreathWorkWorkspace({
  initialView = 'Overview',
  go,
}: {
  initialView?: BreathWorkView;
  go: (route: string) => void;
}) {
  const view = initialView;
  const [records, setRecords] = useState<PracticeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [session, setSession] = useState<PracticeId | null>(null);
  const [skill, setSkill] = useState<Skill | null>(null);
  const [filter, setFilter] = useState('all');
  const [privacy, setPrivacy] = useState(false);
  const [selected, setSelected] = useState<PracticeRecord | null>(null);
  const refresh = useCallback(async () => {
    try {
      setRecords(
        (await listBreathPractices()).sort((a, b) =>
          b.startedAt.localeCompare(a.startedAt),
        ),
      );
    } catch {
      setError(
        'Your practice journal could not be loaded. Retry to reopen your records.',
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [refresh]);
  useRecordRefresh(refresh);
  const summary = practiceSummary(records);
  const goView = (next: BreathWorkView) => go(BREATH_WORK_ROUTES[next]);
  const titles: Record<BreathWorkView, string> = {
    Overview: 'Breath Work',
    Practice: 'Dry Practice',
    'Skill library': 'Skills & Demos',
    'My journal': 'Practice Journal',
    Safety: 'Safety & Guidance',
  };
  const descriptions: Record<BreathWorkView, string> = {
    Overview:
      'Develop relaxation, breath awareness and comfortable, supervised dry holds.',
    Practice:
      'Choose relaxation, body awareness or supervised dry breath hold practice.',
    'Skill library':
      'Illustrated dry practice guides with clear steps and optional playback.',
    'My journal': 'Review your own sessions, comfort ratings and reflections.',
    Safety: 'Practical boundaries for dry breath hold practice and recovery.',
  };
  function exportJournal() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            app: 'ZeusTek Diving Breath Work',
            exportedAt: new Date().toISOString(),
            practices: records,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'zeustek-breath-practice.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="bw-app" aria-label="Breath Work workspace">
      <header className="focus-heading">
        <div className="focus-heading-title">
          <ZeusTekIcon id="freediver" size="heading" />
          <div>
            <span>BREATH WORK · DRY PRACTICE</span>
            <h1>{titles[view]}</h1>
            <p>{descriptions[view]}</p>
          </div>
        </div>
        <div className="record-actions">
          <button className="focus-secondary" onClick={() => setPrivacy(true)}>
            <LockKeyhole size={15} />
            Private journal
          </button>
          {view === 'My journal' && (
            <button
              className="focus-secondary"
              disabled={loading || !records.length}
              onClick={exportJournal}
            >
              <ArrowDownToLine size={15} />
              Export journal
            </button>
          )}
        </div>
      </header>
      <nav className="bw-view-tabs section-tabs" aria-label="Breath Work views">
        {(Object.keys(BREATH_WORK_ROUTES) as BreathWorkView[]).map((item) => (
          <button
            key={item}
            className={view === item ? 'active' : ''}
            aria-current={view === item ? 'page' : undefined}
            onClick={() => goView(item)}
          >
            {titles[item]}
          </button>
        ))}
      </nav>
      {error && (
        <div role="alert" className="bw-error">
          {error}
          <button
            onClick={() => {
              setError('');
              void refresh();
            }}
          >
            Retry
          </button>
        </div>
      )}
      {view === 'Overview' && (
        <>
          <section className="bw-hero focus-card">
            <div className="bw-hero-copy">
              <span className="bw-eyebrow">BREATH CONTROL FOUNDATIONS</span>
              <h2>Relaxation comes first.</h2>
              <p>
                Build familiarity with a calm, natural breath before adding
                holds. Begin with three minutes of quiet breathing, with no
                breath holds.
              </p>
              <button
                className="bw-btn bw-primary"
                onClick={() => setSession('settle')}
              >
                <Play size={15} fill="currentColor" />
                Begin relaxation
                <ArrowRight size={16} />
              </button>
              <div className="bw-hero-meta">
                <span>
                  <Clock3 size={14} />3 minutes
                </span>
                <span>
                  <Feather size={14} />
                  No breath holds
                </span>
              </div>
            </div>
            <div className="bw-hero-art">
              <BreathArt />
            </div>
          </section>
          <div className="bw-stat-grid">
            <Stat
              icon={Wind}
              label="Completed sessions"
              value={
                loading
                  ? '—'
                  : String(
                      records.filter((r) => r.outcome === 'complete').length,
                    )
              }
              detail="Finished guided practices"
            />
            <Stat
              icon={Clock3}
              label="Practice time"
              value={loading ? '—' : String(summary.minutes)}
              suffix="min"
              detail="Recorded in your journal"
            />
            <Stat
              icon={Heart}
              label="Comfort this week"
              value={loading ? '—' : (summary.comfort ?? '—')}
              suffix={summary.comfort ? '/ 5' : ''}
              detail={
                summary.comfort
                  ? 'Your average self-reported comfort'
                  : 'Record a session to start tracking'
              }
            />
          </div>
          <div className="bw-section-head">
            <h2>Choose your practice</h2>
            <button
              className="bw-text-button"
              onClick={() => goView('Practice')}
            >
              All dry practices
              <ArrowRight size={15} />
            </button>
          </div>
          <div className="bw-practice-grid">
            {PRACTICES.map((p) => (
              <PracticeCard key={p.id} practice={p} start={setSession} />
            ))}
          </div>
          <div className="bw-lower-grid">
            <section className="bw-featured-skill focus-card">
              <div className="bw-section-head">
                <h2>Skills & demos</h2>
                <span className="bw-mini-label">ILLUSTRATED GUIDE</span>
              </div>
              <button
                className="bw-demo-preview"
                aria-label="Open natural breathing demo"
                onClick={() => setSkill(SKILLS[0])}
              >
                <BreathArt />
                <span className="bw-play-circle">
                  <Play size={18} fill="currentColor" />
                </span>
              </button>
              <div className="bw-demo-caption">
                <div>
                  <h3>The art of doing less</h3>
                  <p>Learn quiet, unforced breathing in four steps.</p>
                </div>
                <button
                  className="bw-circle-button"
                  aria-label="Open The art of doing less demo"
                  onClick={() => setSkill(SKILLS[0])}
                >
                  <ArrowUpRightIcon />
                </button>
              </div>
            </section>
            <section className="bw-recent focus-card">
              <div className="bw-section-head">
                <h2>Recent practice</h2>
                <button
                  className="bw-text-button"
                  onClick={() => goView('My journal')}
                >
                  Open journal
                  <ArrowRight size={15} />
                </button>
              </div>
              {loading ? (
                <output>Loading your practice records…</output>
              ) : records.length ? (
                <div className="bw-recent-list">
                  {records.slice(0, 3).map((row) => (
                    <button key={row.entityId} onClick={() => setSelected(row)}>
                      <span className="bw-row-icon">
                        <Wind size={18} />
                      </span>
                      <div>
                        <strong>{PRACTICE_NAMES[row.practiceId]}</strong>
                        <small>
                          {dateLabel(row.startedAt)} ·{' '}
                          {formatSeconds(row.durationSeconds)}
                        </small>
                      </div>
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="bw-empty-journal">
                  <BookOpen size={28} />
                  <h3>No practice recorded yet</h3>
                  <p>
                    Save a session with a comfort rating and reflection to start
                    your journal.
                  </p>
                  <button
                    className="bw-text-button"
                    onClick={() => setSession('settle')}
                  >
                    Begin relaxation
                    <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </section>
          </div>
        </>
      )}
      {view === 'Practice' && (
        <>
          <div className="bw-filter" aria-label="Filter practices">
            {[
              ['all', 'All practices'],
              ['relax', 'Relaxation & awareness'],
              ['hold', 'Supervised holds'],
            ].map(([key, label]) => (
              <button
                key={key}
                aria-pressed={filter === key}
                className={filter === key ? 'active' : ''}
                onClick={() => setFilter(key!)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="bw-practice-grid">
            {PRACTICES.filter(
              (p) =>
                filter === 'all' ||
                (filter === 'hold' ? p.id === 'dry-hold' : p.id !== 'dry-hold'),
            ).map((p) => (
              <PracticeCard key={p.id} practice={p} start={setSession} />
            ))}
          </div>
          <section className="bw-practice-guidance focus-card">
            <ShieldCheck size={28} />
            <div>
              <h2>Comfort before duration</h2>
              <p>
                Build familiarity with relaxation before adding holds. Breath
                holds require an attentive, trained buddy on dry land. End a
                hold as soon as you need to breathe; the countdown is never a
                target.
              </p>
              <button
                className="bw-text-button"
                onClick={() => goView('Safety')}
              >
                Read safety guidance
                <ArrowRight size={15} />
              </button>
            </div>
          </section>
        </>
      )}
      {view === 'Skill library' && (
        <div className="bw-skills-grid">
          {SKILLS.map((item, i) => (
            <button
              key={item.id}
              className="bw-skill-card focus-card"
              onClick={() => setSkill(item)}
            >
              <div className="bw-skill-image">
                <BreathArt variant={item.id} />
                <span className="bw-play-circle">
                  <Play size={18} fill="currentColor" />
                </span>
                <span className="bw-lesson-number">0{i + 1}</span>
              </div>
              <div className="bw-skill-copy">
                <span className="bw-eyebrow">{item.category}</span>
                <h2>{item.name}</h2>
                <p>{item.copy}</p>
                <div>
                  <span>
                    <BookOpen size={14} />4 illustrated steps
                  </span>
                  <span>
                    {item.length}
                    <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      {view === 'My journal' && (
        <>
          <div className="bw-journal-summary">
            <span>
              <b>{summary.sessions}</b> recorded sessions
            </span>
            <span>
              <b>{summary.minutes}</b> minutes of practice
            </span>
            <span>
              <b>{summary.recent}</b> in the past 7 days
            </span>
          </div>
          {loading ? (
            <output>Loading your journal…</output>
          ) : records.length ? (
            <div className="bw-journal-list">
              {records.map((row) => (
                <button key={row.entityId} onClick={() => setSelected(row)}>
                  <span className="bw-journal-date">
                    <b>{new Date(row.startedAt).getDate()}</b>
                    <span>
                      {new Date(row.startedAt).toLocaleDateString('en-GB', {
                        month: 'short',
                      })}
                    </span>
                  </span>
                  <div>
                    <h2>{PRACTICE_NAMES[row.practiceId]}</h2>
                    <p>{row.notes || 'No written reflection.'}</p>
                    <span className="bw-journal-meta">
                      {formatSeconds(row.durationSeconds)} · Comfort{' '}
                      {row.comfort}/5 ·{' '}
                      {row.outcome === 'complete' ? 'Completed' : 'Ended early'}
                    </span>
                  </div>
                  <ChevronRight size={19} />
                </button>
              ))}
            </div>
          ) : (
            <section className="bw-large-empty focus-card">
              <BookOpen size={35} />
              <h2>No practice recorded yet</h2>
              <p>
                Complete or stop a session, then save your comfort rating and
                notes.
              </p>
              <button
                className="bw-btn bw-primary"
                onClick={() => setSession('settle')}
              >
                Begin relaxation
                <ArrowRight size={16} />
              </button>
            </section>
          )}
        </>
      )}
      {view === 'Safety' && <SafetyContent />}
      <footer className="bw-footer">
        <span>
          <ShieldCheck size={15} />
          Dry practice only. A trained buddy is required for holds.
        </span>
        <button className="bw-text-button" onClick={() => goView('Safety')}>
          Safety & guidance
          <ArrowRight size={14} />
        </button>
      </footer>
      {session && (
        <SessionSetup
          id={session}
          close={() => setSession(null)}
          saved={() => void refresh()}
        />
      )}
      {skill && (
        <SkillDemo
          skill={skill}
          close={() => setSkill(null)}
          practice={(id) => {
            setSkill(null);
            setSession(id);
          }}
        />
      )}
      {privacy && (
        <AccessibleDialog
          label="Private Breath Work journal"
          className="bw-dialog bw-info-dialog"
          close={() => setPrivacy(false)}
        >
          <DialogHeading
            title="Your private practice journal"
            kicker="ZEUSTEK DIVING"
            close={() => setPrivacy(false)}
          />
          <LockKeyhole size={30} />
          <p>
            Your journal uses your existing ZeusTek sign-in and account-scoped
            record system. Practice records are not shared with other household
            members.
          </p>
          <p>
            Sessions use the existing device storage, sync and backup tools. Use
            a trusted device and protect its lock screen. Exported journal files
            are under your control.
          </p>
          <p>
            Illustrated demos run inside ZeusTek, without third-party video
            embeds or public leaderboards.
          </p>
          <button
            className="bw-btn bw-primary"
            onClick={() => setPrivacy(false)}
          >
            Done
            <Check size={16} />
          </button>
        </AccessibleDialog>
      )}
      {selected && (
        <JournalDetail
          record={selected}
          close={() => setSelected(null)}
          removed={() => {
            setSelected(null);
            void refresh();
          }}
        />
      )}
    </section>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M5 15 15 5M5 5h10v10" />
    </svg>
  );
}
function dateLabel(date: string) {
  return new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}
function Stat({
  icon: Icon,
  label,
  value,
  suffix,
  detail,
}: {
  icon: typeof Wind;
  label: string;
  value: string;
  suffix?: string;
  detail: string;
}) {
  return (
    <section className="bw-stat">
      <div>
        <span>{label}</span>
        <Icon size={17} strokeWidth={1.5} />
      </div>
      <strong>
        {value}
        <small>{suffix}</small>
      </strong>
      <p>{detail}</p>
    </section>
  );
}
function PracticeCard({
  practice: p,
  start,
}: {
  practice: (typeof PRACTICES)[number];
  start: (id: PracticeId) => void;
}) {
  const Icon = p.icon;
  return (
    <section className={`bw-practice-card bw-practice-${p.id}`}>
      <div className="bw-practice-card-top">
        <span className="bw-practice-icon">
          <Icon size={23} strokeWidth={1.5} />
        </span>
        <span className="bw-practice-time">
          <Clock3 size={12} />
          {p.id === 'dry-hold' ? 'Customisable' : '3 min'}
        </span>
      </div>
      <span className="bw-eyebrow">{p.category}</span>
      <h3>{PRACTICE_NAMES[p.id]}</h3>
      <p>{p.copy}</p>
      <div className="bw-practice-card-bottom">
        <span>
          {p.id === 'dry-hold' ? (
            <ShieldCheck size={13} />
          ) : (
            <span className="bw-tiny-dot" />
          )}
          {p.tag}
        </span>
        <button
          className="bw-circle-button"
          aria-label={`Start ${PRACTICE_NAMES[p.id]}`}
          onClick={() => start(p.id)}
        >
          <ArrowRight size={17} />
        </button>
      </div>
    </section>
  );
}
function DialogHeading({
  title,
  kicker,
  close,
  guardUnsaved = true,
}: {
  title: string;
  kicker: string;
  close: () => void;
  guardUnsaved?: boolean;
}) {
  return (
    <div className="bw-dialog-heading">
      <div>
        <span className="bw-eyebrow">{kicker}</span>
        <h2>{title}</h2>
      </div>
      <button
        className="bw-close"
        aria-label="Close dialog"
        data-dialog-close={guardUnsaved || undefined}
        onClick={close}
      >
        <X size={21} />
      </button>
    </div>
  );
}

function SkillDemo({
  skill,
  close,
  practice,
}: {
  skill: Skill;
  close: () => void;
  practice: (id: PracticeId) => void;
}) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const item = skill.steps[step]!;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(
      () => setStep((s) => (s + 1) % skill.steps.length),
      12000,
    );
    return () => clearInterval(id);
  }, [playing, skill]);
  return (
    <AccessibleDialog
      label={skill.name}
      className="bw-dialog bw-demo-dialog"
      close={close}
    >
      <DialogHeading title={skill.name} kicker={skill.category} close={close} />
      <div className="bw-full-demo">
        <BreathArt variant={skill.id} animated={playing} />
        <button className="bw-demo-toggle" onClick={() => setPlaying(!playing)}>
          {playing ? <Square size={13} /> : <Play size={13} />}
          {playing ? 'Pause demo' : 'Play illustrated demo'}
        </button>
      </div>
      <p className="bw-demo-note">
        Illustration only. Breathe at your own natural pace.
      </p>
      <div className="bw-step-progress" aria-label={`Step ${step + 1} of 4`}>
        {skill.steps.map((_, i) => (
          <button
            key={i}
            className={i === step ? 'active' : ''}
            onClick={() => {
              setStep(i);
              setPlaying(false);
            }}
            aria-label={`Show step ${i + 1}`}
            aria-current={i === step ? 'step' : undefined}
          />
        ))}
      </div>
      <div className="bw-step-copy" aria-live="polite">
        <span className="bw-eyebrow">STEP 0{step + 1} / 04</span>
        <h3>{item[0]}</h3>
        <p>{item[1]}</p>
      </div>
      <div className="bw-dialog-actions">
        <button
          className="bw-btn bw-outline"
          disabled={step === 0}
          onClick={() => {
            setStep(step - 1);
            setPlaying(false);
          }}
        >
          <ChevronLeft size={16} />
          Previous
        </button>
        {step < 3 ? (
          <button
            className="bw-btn bw-primary"
            onClick={() => {
              setStep(step + 1);
              setPlaying(false);
            }}
          >
            Next step
            <ChevronRight size={16} />
          </button>
        ) : (
          <button
            className="bw-btn bw-primary"
            onClick={() =>
              practice(
                skill.id === 'setup' || skill.id === 'recover'
                  ? 'dry-hold'
                  : skill.id === 'release'
                    ? 'body-scan'
                    : 'settle',
              )
            }
          >
            Try this practice
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </AccessibleDialog>
  );
}

function SessionSetup({
  id,
  close,
  saved,
}: {
  id: PracticeId;
  close: () => void;
  saved: () => void;
}) {
  const [settings, setSettings] = useState<HoldSettings>(DEFAULT_HOLD_SETTINGS);
  const [checks, setChecks] = useState<boolean[]>([false, false, false]);
  const [started, setStarted] = useState(false);
  const phases = useMemo(() => makePractice(id, settings), [id, settings]);
  const isHold = id === 'dry-hold';
  if (started)
    return (
      <SessionRunner id={id} phases={phases} close={close} saved={saved} />
    );
  const ready = checks[0] && checks[1] && (!isHold || checks[2]);
  return (
    <AccessibleDialog
      label={`Prepare ${PRACTICE_NAMES[id]}`}
      className="bw-dialog bw-setup-dialog"
      close={close}
    >
      <DialogHeading
        title={PRACTICE_NAMES[id]}
        kicker="A MOMENT BEFORE YOU BEGIN"
        close={close}
      />
      <div className="bw-setup-intro">
        <span className="bw-practice-icon">
          {isHold ? <Timer size={24} /> : <Wind size={24} />}
        </span>
        <div>
          <strong>
            {formatSeconds(phases.reduce((sum, p) => sum + p.seconds, 0))} of
            guided practice
          </strong>
          <p>
            {isHold
              ? '60s settle → gentle hold → full recovery, each round.'
              : 'Natural breathing throughout. No breath holds.'}
          </p>
        </div>
      </div>
      {isHold && (
        <>
          <div className="bw-settings">
            <label>
              Hold limit
              <select
                value={settings.holdSeconds}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    holdSeconds: Number(e.target.value),
                  })
                }
              >
                {[5, 10, 15, 20, 30, 45, 60].map((s) => (
                  <option key={s} value={s}>
                    {s} sec
                  </option>
                ))}
              </select>
            </label>
            <label>
              Rounds
              <select
                value={settings.rounds}
                onChange={(e) =>
                  setSettings({ ...settings, rounds: Number(e.target.value) })
                }
              >
                {[1, 2, 3, 4].map((s) => (
                  <option key={s} value={s}>
                    {s} {s === 1 ? 'round' : 'rounds'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Recovery
              <select
                value={settings.recoverySeconds}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    recoverySeconds: Number(e.target.value),
                  })
                }
              >
                {[90, 120].map((s) => (
                  <option key={s} value={s}>
                    {s} sec
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="bw-warning">
            <ShieldCheck size={17} />
            These are app limits, not a guarantee of a safe hold time. Breathe
            as soon as you need to; never wait for the timer.
          </p>
        </>
      )}
      <div className="bw-checks">
        {[
          'I’m resting in a supported position on dry land, away from water, driving and exercise.',
          isHold
            ? 'I feel well, will not hyperventilate, and will stop at the first need to breathe or any discomfort.'
            : 'I feel well and will keep breathing naturally, without forcing deep or rapid breaths.',
          ...(isHold
            ? [
                'An attentive adult trained in breath hold safety and first aid is here to supervise me throughout.',
              ]
            : []),
        ].map((text, i) => (
          <label key={text}>
            <input
              type="checkbox"
              checked={checks[i] ?? false}
              onChange={(e) =>
                setChecks((old) =>
                  old.map((v, n) => (n === i ? e.target.checked : v)),
                )
              }
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
      <p className="bw-small-copy">
        If you have heart or lung disease, fainting or seizures, are pregnant,
        or have other health concerns, get medical advice before breath hold
        practice. This app does not assess fitness or replace a qualified
        instructor.
      </p>
      <button
        className="bw-btn bw-primary bw-full-width"
        disabled={!ready}
        onClick={() => setStarted(true)}
      >
        <Play size={15} fill="currentColor" />
        Begin practice
        <ArrowRight size={16} />
      </button>
    </AccessibleDialog>
  );
}

function SessionRunner({
  id,
  phases,
  close,
  saved: onSaved,
}: {
  id: PracticeId;
  phases: Phase[];
  close: () => void;
  saved: () => void;
}) {
  const [timer, setTimer] = useState(() => startTimer(performance.now()));
  const [startedAt] = useState(() => new Date().toISOString());
  const [entityId] = useState(() => crypto.randomUUID());
  const [comfort, setComfort] = useState(3);
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [interruption, setInterruption] = useState('');
  const saving = useRef(false);
  useEffect(() => {
    if (saved) return;
    return recordNavigation.register(() => {
      setTimer((t) => stopTimer(t, phases));
      setInterruption(
        'Navigation paused and practice stopped. Save or close your reflection before leaving.',
      );
    });
  }, [saved, phases]);
  const phase = phases[timer.index];
  const running = timer.status === 'running';
  const stop = useCallback(
    () => setTimer((t) => stopTimer(t, phases)),
    [phases],
  );
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(
      () => setTimer((t) => tickTimer(t, phases, performance.now())),
      150,
    );
    const hidden = () => {
      if (document.visibilityState === 'hidden') {
        stop();
        setInterruption(
          'The page was hidden. Practice stopped; resume normal breathing.',
        );
      }
    };
    const pageHide = () => stop();
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', pageHide);
    window.addEventListener('beforeunload', leave);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', pageHide);
      window.removeEventListener('beforeunload', leave);
    };
  }, [running, phases, stop]);
  async function save() {
    if (saving.current || saved) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await saveBreathPractice({
        entityId,
        practiceId: id,
        startedAt,
        durationSeconds: Math.max(1, Math.floor(timer.elapsedMs / 1000)),
        holds: timer.holds,
        outcome: timer.status === 'complete' ? 'complete' : 'stopped',
        comfort,
        notes,
      });
      setSaved(true);
      onSaved();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not save. Your reflection is still here; try again.',
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const guide =
    phase?.kind === 'hold'
      ? 'Only while comfortable. Breathe as soon as you need to.'
      : phase?.kind === 'scan'
        ? [
            'Soften your forehead and jaw.',
            'Let your shoulders and hands rest.',
            'Notice your chest and abdomen without changing your breath.',
            'Let your hips and legs feel supported.',
          ][Math.min(3, Math.floor(timer.phaseElapsedMs / 45000))]
        : phase?.kind === 'recover'
          ? 'Breathe normally. Rest fully, with your buddy still attentive.'
          : 'Let your breath find its own rhythm. Nothing to force.';
  return (
    <AccessibleDialog
      label={`${PRACTICE_NAMES[id]} session`}
      className="bw-dialog bw-session-dialog"
      editable
      dirty={!saved && timer.elapsedMs >= 1000}
      trackInteractions={false}
      close={() => {
        if (running) stop();
        else close();
      }}
      onEscape={() => {
        if (running) stop();
        else if (saved || timer.elapsedMs < 1000) close();
      }}
    >
      <DialogHeading
        guardUnsaved={!running}
        title={PRACTICE_NAMES[id]}
        kicker={
          running
            ? 'YOUR GUIDED PRACTICE'
            : saved
              ? 'MOMENT RECORDED'
              : 'TIME TO CHECK IN'
        }
        close={() => {
          if (running) stop();
          else close();
        }}
      />
      {running && phase ? (
        <>
          <output className="bw-session-status">
            {phase.kind === 'hold'
              ? 'Gentle hold'
              : phase.kind === 'recover'
                ? 'Rest & recover'
                : phase.kind === 'scan'
                  ? 'Body awareness'
                  : 'Breathe naturally'}
            {id === 'dry-hold' && (
              <span>
                Round {phase.round} of {(phases.length - 1) / 2}
              </span>
            )}
          </output>
          <div
            className={`bw-timer-orb ${phase.kind === 'hold' ? 'holding' : ''}`}
            style={
              {
                '--bw-progress': `${(timer.phaseElapsedMs / (phase.seconds * 1000)) * 360}deg`,
              } as CSSProperties
            }
          >
            <div>
              <span>
                {phase.kind === 'hold'
                  ? 'COMFORT COMES FIRST'
                  : 'TAKE YOUR TIME'}
              </span>
              <strong
                role="timer"
                aria-label={`${formatSeconds(phase.seconds - timer.phaseElapsedMs / 1000)} remaining`}
              >
                {formatSeconds(phase.seconds - timer.phaseElapsedMs / 1000)}
              </strong>
              <small>{phase.label}</small>
            </div>
          </div>
          <p className="bw-session-guide" aria-live="polite">
            {guide}
          </p>
          <div className="bw-session-actions">
            {phase.kind === 'hold' && (
              <button
                className="bw-btn bw-primary"
                onClick={() =>
                  setTimer((t) =>
                    endHold(tickTimer(t, phases, performance.now()), phases),
                  )
                }
              >
                <Wind size={18} />
                Breathe now · end hold
              </button>
            )}
            <button className="bw-btn bw-stop" onClick={stop}>
              <Square size={13} fill="currentColor" />
              Stop practice & breathe normally
            </button>
          </div>
          <div className="bw-session-progress">
            {phases.map((p, i) => (
              <span
                key={i}
                title={p.label}
                className={i <= timer.index ? 'active' : ''}
              />
            ))}
          </div>
          <p className="bw-small-copy bw-center">
            You can stop at any time. The timer is never a target.
          </p>
        </>
      ) : (
        <>
          <div className="bw-finished">
            <span>
              <Check size={27} strokeWidth={1.5} />
            </span>
            <h3>
              {saved
                ? 'Practice saved to your journal.'
                : timer.status === 'complete'
                  ? 'Practice complete.'
                  : 'Listening to yourself is progress.'}
            </h3>
            <p>
              {interruption ||
                (timer.status === 'stopped'
                  ? 'Practice ended. Breathe normally and rest. You do not need to finish a session to benefit from a pause.'
                  : 'Breathe normally, take your time, and notice how you feel.')}
            </p>
            <strong>
              {formatSeconds(timer.elapsedMs / 1000)}
              <small>time in practice</small>
            </strong>
          </div>
          {!saved ? (
            <>
              <fieldset className="bw-comfort">
                <legend>How comfortable did it feel?</legend>
                <div>
                  {[
                    'Uncomfortable',
                    'A little tense',
                    'Okay',
                    'Comfortable',
                    'Very relaxed',
                  ].map((label, i) => (
                    <button
                      key={label}
                      aria-label={`${i + 1}: ${label}`}
                      aria-pressed={comfort === i + 1}
                      onClick={() => setComfort(i + 1)}
                      className={comfort === i + 1 ? 'active' : ''}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <p>
                  {
                    [
                      'Uncomfortable — choose an easier practice or stop.',
                      'A little tense',
                      'Okay',
                      'Comfortable',
                      'Very relaxed',
                    ][comfort - 1]
                  }
                </p>
              </fieldset>
              <label className="bw-note-label">
                Practice notes <span>optional</span>
                <textarea
                  value={notes}
                  maxLength={2000}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="What helped you relax? What did you notice?"
                  rows={3}
                />
              </label>
              {error && (
                <p className="bw-error" role="alert">
                  {error}
                </p>
              )}
              <button
                disabled={busy || timer.elapsedMs < 1000}
                className="bw-btn bw-primary bw-full-width"
                onClick={() => void save()}
              >
                <BookOpen size={16} />
                {busy ? 'Saving your moment…' : 'Save to my journal'}
              </button>
              <p className="bw-small-copy bw-center">
                Saved to this device first; the existing account sync handles
                cloud backup.
              </p>
            </>
          ) : (
            <button className="bw-btn bw-primary bw-full-width" onClick={close}>
              Back to Breath Work
              <ArrowRight size={16} />
            </button>
          )}
        </>
      )}
    </AccessibleDialog>
  );
}

function JournalDetail({
  record,
  close,
  removed,
}: {
  record: PracticeRecord;
  close: () => void;
  removed: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function remove() {
    setBusy(true);
    try {
      await removeBreathPractice(record.entityId);
      removed();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not delete this practice.',
      );
      setBusy(false);
    }
  }
  return (
    <AccessibleDialog
      label="Practice reflection"
      className="bw-dialog bw-info-dialog"
      close={close}
    >
      <DialogHeading
        title={PRACTICE_NAMES[record.practiceId]}
        kicker="YOUR PRACTICE REFLECTION"
        close={close}
      />
      <div className="bw-detail-stats">
        <span>
          <b>{formatSeconds(record.durationSeconds)}</b>Duration
        </span>
        <span>
          <b>{record.comfort}/5</b>Comfort
        </span>
        <span>
          <b>{record.outcome === 'complete' ? 'Complete' : 'Ended early'}</b>
          Outcome
        </span>
      </div>
      <p className="bw-small-copy">
        {new Date(record.startedAt).toLocaleString('en-GB')}
      </p>
      {record.holds.length > 0 && (
        <p>Recorded holds: {record.holds.map((s) => `${s}s`).join(' · ')}</p>
      )}
      <p className="bw-reflection-text">
        {record.notes || 'No written reflection for this moment.'}
      </p>
      {error && (
        <p className="bw-error" role="alert">
          {error}
        </p>
      )}
      {confirm ? (
        <div className="bw-delete-confirm">
          <p>
            Delete this practice from your journal? This will sync through your
            account.
          </p>
          <button
            className="bw-btn bw-outline"
            onClick={() => setConfirm(false)}
          >
            Keep practice
          </button>
          <button
            className="bw-btn bw-stop"
            disabled={busy}
            onClick={() => void remove()}
          >
            {busy ? 'Deleting…' : 'Delete practice'}
          </button>
        </div>
      ) : (
        <div className="bw-dialog-actions">
          <button
            className="bw-text-button bw-danger"
            onClick={() => setConfirm(true)}
          >
            <Trash2 size={15} />
            Delete practice
          </button>
          <button className="bw-btn bw-primary" onClick={close}>
            Done
            <Check size={15} />
          </button>
        </div>
      )}
    </AccessibleDialog>
  );
}

function SafetyContent() {
  return (
    <div className="bw-safety-content">
      <section className="bw-safety-intro">
        <ShieldCheck size={35} strokeWidth={1.3} />
        <h2>Dry practice deserves real care.</h2>
        <p>
          Breath holding can cause loss of consciousness, including on dry land.
          No app, countdown or comfortable sensation can guarantee your oxygen
          level is safe.
        </p>
      </section>
      <div className="bw-safety-grid">
        {[
          [
            'Always on dry land',
            'Practise lying down or safely reclined with support. Never use this trainer in a pool, bath or other water, while standing, walking, driving or exercising.',
          ],
          [
            'Have a trained buddy for holds',
            'An attentive adult trained in breath hold safety and first aid must directly supervise breath holds and recovery. A camera, remote call or timer is not a safety buddy.',
          ],
          [
            'Breathe naturally',
            'Never hyperventilate, take repeated deep or rapid breaths, pack your lungs, or do forced empty-lung holds. Avoid nose clips or anything that could obstruct breathing.',
          ],
          [
            'Finish before strain',
            'End every hold as soon as you need to breathe. Do not force through contractions or distress. Use the full recovery time; do not chase records or compete with yourself.',
          ],
          [
            'Check your health',
            'Seek medical advice before breath hold practice if you have heart or lung conditions, fainting, seizures, are pregnant, or have other health concerns. Use a qualified freediving instructor for individual guidance.',
          ],
          [
            'Know when to stop',
            'Stop and breathe normally for dizziness, tingling, visual changes, confusion, chest pain or feeling faint. Loss of consciousness, breathing difficulty or persistent symptoms need urgent medical help; call your local emergency number (999/112 in the UK).',
          ],
        ].map(([title, copy], i) => (
          <section key={title}>
            <span>0{i + 1}</span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </section>
        ))}
      </div>
      <section className="bw-sources">
        <h2>
          <CircleHelp size={20} />
          Read the guidance
        </h2>
        <p>
          These references informed the safety boundaries. The illustrated demos
          are app-created educational guides; they do not replace medical advice
          or supervised instruction.
        </p>
        <a
          href="https://dan.org/alert-diver/article/hypoxia-in-breath-hold-diving/"
          target="_blank"
          rel="noreferrer"
        >
          Divers Alert Network · Hypoxia in breath hold diving
          <ArrowUpRightIcon />
        </a>
        <a
          href="https://pubmed.ncbi.nlm.nih.gov/34157738/"
          target="_blank"
          rel="noreferrer"
        >
          Diving and Hyperbaric Medicine · Risks in unsupervised dry apnoea
          <ArrowUpRightIcon />
        </a>
        <small>
          Guidance reviewed 1 December 2026. Fixed recovery periods and the
          60-second app cap are conservative product choices, not medically
          validated personal limits.
        </small>
      </section>
    </div>
  );
}
