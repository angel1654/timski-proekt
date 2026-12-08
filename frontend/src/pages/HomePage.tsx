import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Flame,
  KeyRound,
  Radio,
  Search,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { competitionsApi, matchesApi } from '../api/endpoints';
import { extractApiError } from '../api/client';
import { saveCompetitionAccessCode } from '../lib/accessCodeStorage';
import { useToast } from '../context/ToastContext';
import type {
  CompetitionResponse,
  MatchResponse,
  MatchStatus,
  SportType,
} from '../types/api';
import { MatchCard } from '../components/MatchCard';
import { MatchFeedRow } from '../components/MatchFeedRow';
import { MatchSpotlightPanel } from '../components/MatchSpotlightPanel';
import {
  CompetitionStatusBadge,
  SportSticker,
  VisibilityBadge,
} from '../components/SportBadges';
import {
  BouncyLoader,
  EmptyStickerCard,
  InlineAlert,
} from '../components/CartoonFeedback';

type MatchFilter = 'ALL' | MatchStatus;
type SportFilter = 'ALL' | SportType;

const FILTER_TABS: { value: MatchFilter; label: string; activeBg: string }[] = [
  { value: 'ALL', label: 'All', activeBg: 'bg-[#FFD43B] text-slate-900' },
  { value: 'LIVE', label: 'Live', activeBg: 'bg-[#FF4D6D] text-white' },
  { value: 'PAUSED', label: 'Paused', activeBg: 'bg-[#FDE047] text-slate-900' },
  { value: 'SCHEDULED', label: 'Scheduled', activeBg: 'bg-[#38BDF8] text-slate-900' },
  { value: 'FINISHED', label: 'Finished', activeBg: 'bg-[#34D399] text-slate-900' },
];

const SPORT_FILTERS: { value: SportFilter; label: string; activeBg: string }[] = [
  { value: 'ALL', label: 'All Sports', activeBg: 'bg-slate-900 text-white' },
  { value: 'FUTSAL', label: 'Futsal', activeBg: 'bg-[#34D399] text-slate-900' },
  { value: 'BASKETBALL', label: 'Basketball', activeBg: 'bg-[#FF8C1A] text-slate-900' },
  { value: 'HANDBALL', label: 'Handball', activeBg: 'bg-[#38BDF8] text-slate-900' },
];

const INITIAL_COMPETITIONS_LIMIT = 6;

export function HomePage() {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [liveMatches, setLiveMatches] = useState<MatchResponse[]>([]);
  const [publicMatches, setPublicMatches] = useState<MatchResponse[]>([]);
  const [publicCompetitions, setPublicCompetitions] = useState<CompetitionResponse[]>([]);

  const [statusFilter, setStatusFilter] = useState<MatchFilter>('ALL');
  const [sportFilter, setSportFilter] = useState<SportFilter>('ALL');
  const [teamSearch, setTeamSearch] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  const [showAllCompetitions, setShowAllCompetitions] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [accessCode, setAccessCode] = useState('');
  const [joiningPrivate, setJoiningPrivate] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      matchesApi.getLive(),
      matchesApi.getPublic(),
      competitionsApi.getPublic(),
    ])
      .then(([live, allPub, comps]) => {
        if (!active) return;
        setLiveMatches(live);
        setPublicMatches(allPub);
        setPublicCompetitions(comps);
      })
      .catch((err) => {
        if (!active) return;
        const msg = extractApiError(err, 'Failed to load public match center.');
        setError(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (location.hash === '#public-leagues' && !loading) {
      document.getElementById('public-leagues')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash, loading]);

  const filteredMatches = useMemo(() => {
    const query = teamSearch.trim().toLowerCase();
    return publicMatches.filter((m) => {
      const statusOk = statusFilter === 'ALL' || m.status === statusFilter;
      const sportOk = sportFilter === 'ALL' || m.sportType === sportFilter;
      const searchOk =
        !query ||
        m.homeTeamName.toLowerCase().includes(query) ||
        m.awayTeamName.toLowerCase().includes(query) ||
        (m.homeTeamCode && m.homeTeamCode.toLowerCase().includes(query)) ||
        (m.awayTeamCode && m.awayTeamCode.toLowerCase().includes(query));
      return statusOk && sportOk && searchOk;
    });
  }, [publicMatches, statusFilter, sportFilter, teamSearch]);

  // Always keep a valid match selected (defaults to the first match in the current filter)
  useEffect(() => {
    if (filteredMatches.length === 0) {
      setSelectedMatchId(null);
      return;
    }
    const stillVisible = filteredMatches.some((m) => m.id === selectedMatchId);
    if (!stillVisible) {
      setSelectedMatchId(filteredMatches[0].id);
    }
  }, [filteredMatches, selectedMatchId]);

  const selectedMatch = useMemo(() => {
    if (filteredMatches.length === 0) return null;
    return filteredMatches.find((m) => m.id === selectedMatchId) ?? filteredMatches[0];
  }, [filteredMatches, selectedMatchId]);

  const handleLiveMatchUpdate = useCallback((updated: MatchResponse) => {
    setPublicMatches((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    setLiveMatches((prev) => {
      const exists = prev.some((m) => m.id === updated.id);
      if (updated.status === 'LIVE') {
        return exists ? prev.map((m) => (m.id === updated.id ? updated : m)) : [updated, ...prev];
      }
      return exists ? prev.filter((m) => m.id !== updated.id) : prev;
    });
  }, []);

  const handleJoinPrivate = async (e: FormEvent) => {
    e.preventDefault();
    const clean = accessCode.trim().toUpperCase();
    if (!clean) return;

    setJoiningPrivate(true);
    try {
      const comp = await competitionsApi.getByAccessCode(clean);
      saveCompetitionAccessCode(comp.id, clean);
      toast.success(`Unlocked "${comp.name}"!`);
      navigate(`/competitions/${comp.id}?code=${encodeURIComponent(clean)}`);
    } catch (err) {
      toast.error(extractApiError(err, 'No private competition found with that access code.'));
    } finally {
      setJoiningPrivate(false);
    }
  };

  const visibleCompetitions = showAllCompetitions
    ? publicCompetitions
    : publicCompetitions.slice(0, INITIAL_COMPETITIONS_LIMIT);

  return (
    <div className="space-y-10 pb-14">
      {/* Hero + Join Private Competition Grid */}
      <section className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <div className="comic-card relative overflow-hidden bg-gradient-to-br from-[#FFD43B] via-[#FFE57F] to-[#FFF3B0] p-6 sm:p-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border-2 border-slate-900 bg-white px-3.5 py-1 text-xs font-extrabold shadow-[2px_2px_0px_0px_#0f172a]">
            <Zap className="h-3.5 w-3.5 stroke-[2.5] text-[#FF8C1A]" />
            Futsal • Basketball • Handball
          </div>
          <h1 className="font-display text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
            Live Scores, Standings & Arcade-Fast Match Tracking!
          </h1>
          <p className="mt-3 max-w-xl text-base font-bold text-slate-800">
            Follow public leagues in real time, watch live play-by-play updates over WebSockets, or unlock private friend tournaments with a 6-character code.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#public-matches"
              className="comic-btn inline-flex items-center gap-2 bg-[#22C55E] px-5 py-3 text-sm text-slate-900"
            >
              <Flame className="h-4 w-4 stroke-[2.5]" />
              Explore Matches
            </a>
            <a
              href="#public-leagues"
              className="comic-btn inline-flex items-center gap-2 bg-white px-5 py-3 text-sm text-slate-900"
            >
              <Trophy className="h-4 w-4 stroke-[2.5] text-[#FF8C1A]" />
              Browse Leagues
            </a>
          </div>
        </div>

        {/* Join Private Competition Card */}
        <div className="comic-card flex flex-col justify-between bg-gradient-to-br from-[#E9D5FF] via-[#F3E8FF] to-[#FEF9C3] p-6">
          <div>
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-[#A855F7] px-3 py-1 text-xs font-extrabold text-white shadow-[2px_2px_0px_0px_#0f172a]">
              <KeyRound className="h-3.5 w-3.5 stroke-[2.5]" />
              Private League Pass
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Join Private Competition
            </h2>
            <p className="mt-1 text-sm font-bold text-slate-700">
              Got a 6-character invite code from your organizer? Enter it below to jump right into the standings and live matches!
            </p>
          </div>

          <form onSubmit={handleJoinPrivate} className="mt-5 space-y-3">
            <input
              type="text"
              maxLength={12}
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
              placeholder="ENTER CODE (e.g. A1B2C3)"
              aria-label="Private competition access code"
              className="comic-input font-display w-full px-4 py-3 text-center text-lg font-bold tracking-[0.22em] text-slate-900 uppercase placeholder:tracking-normal placeholder:font-body placeholder:text-sm placeholder:font-bold placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={joiningPrivate || !accessCode.trim()}
              className="comic-btn flex w-full items-center justify-center gap-2 bg-[#A855F7] px-5 py-3 text-base text-white hover:bg-[#9333EA]"
            >
              <span>{joiningPrivate ? 'Unlocking...' : 'Unlock Private League'}</span>
              <ArrowRight className="h-4 w-4 stroke-[2.5]" />
            </button>
          </form>
        </div>
      </section>

      {error && <InlineAlert message={error} />}

      {loading ? (
        <BouncyLoader label="Warming up the scoreboard..." />
      ) : (
        <>
          {/* Live Now Strip */}
          <section aria-labelledby="live-now-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-[2.5px] border-slate-900 bg-[#FF4D6D] text-white shadow-[3px_3px_0px_0px_#0f172a]">
                  <Radio className="h-5 w-5 stroke-[2.5] animate-pulse" />
                </span>
                <div>
                  <h2 id="live-now-heading" className="font-display text-2xl font-bold text-slate-900">
                    Live Now
                  </h2>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Happening right this second
                  </p>
                </div>
              </div>
              <span className="comic-pill bg-[#FFE4E6] px-3 py-1 text-xs text-slate-900">
                {liveMatches.length} Live {liveMatches.length === 1 ? 'Match' : 'Matches'}
              </span>
            </div>

            {liveMatches.length === 0 ? (
              <div className="comic-card-sm flex items-center justify-between gap-4 bg-[#FFFDF7] px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-slate-900 bg-[#FEF9C3]">
                    <Sparkles className="h-5 w-5 stroke-[2.5] text-[#CA8A04]" />
                  </span>
                  <p className="text-sm font-bold text-slate-700">
                    No public matches are live right now. Check upcoming fixtures below or start one from your Dashboard!
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {liveMatches.map((match) => (
                  <MatchCard key={match.id} match={match} highlightLive />
                ))}
              </div>
            )}
          </section>

          {/* Split-Pane Interactive Public Matches Center */}
          <section id="public-matches" aria-labelledby="public-matches-heading" className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-[2.5px] border-slate-900 bg-[#FF8C1A] text-slate-900 shadow-[3px_3px_0px_0px_#0f172a]">
                  <Flame className="h-5 w-5 stroke-[2.5]" />
                </span>
                <div>
                  <h2 id="public-matches-heading" className="font-display text-2xl font-bold text-slate-900">
                    Public Matches Center
                  </h2>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Scroll the feed &amp; click any match for a live preview
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {FILTER_TABS.map((tab) => {
                  const active = statusFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setStatusFilter(tab.value)}
                      className={`comic-btn px-3.5 py-1.5 text-xs sm:text-sm ${
                        active ? tab.activeBg : 'bg-white text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Secondary Sport Filter & Team Search Strip */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {SPORT_FILTERS.map((sf) => {
                  const active = sportFilter === sf.value;
                  return (
                    <button
                      key={sf.value}
                      type="button"
                      onClick={() => setSportFilter(sf.value)}
                      className={`comic-pill cursor-pointer px-3 py-1 text-xs transition-transform hover:-translate-y-0.5 ${
                        active ? sf.activeBg : 'bg-white text-slate-700 hover:bg-[#FFFDF5]'
                      }`}
                    >
                      {sf.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-64 sm:flex-initial">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[2.5] text-slate-500" />
                  <input
                    type="text"
                    value={teamSearch}
                    onChange={(e) => setTeamSearch(e.target.value)}
                    placeholder="Search team name or code..."
                    aria-label="Search public matches by team name or code"
                    className="comic-input w-full py-1.5 pl-9 pr-8 text-xs font-bold text-slate-900 placeholder:text-slate-400"
                  />
                  {teamSearch && (
                    <button
                      type="button"
                      onClick={() => setTeamSearch('')}
                      aria-label="Clear team search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-500 hover:text-slate-900"
                    >
                      <X className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                  )}
                </div>
                <span className="comic-pill bg-white px-3 py-1 text-xs text-slate-700">
                  {filteredMatches.length} {filteredMatches.length === 1 ? 'Match' : 'Matches'}
                </span>
              </div>
            </div>

            {filteredMatches.length === 0 ? (
              <EmptyStickerCard
                icon={<Flame className="h-7 w-7 stroke-[2.5] text-slate-900" />}
                title="No matches in this filter"
                description="Try switching status or sport filters above, or create a public league in your Organizer Dashboard!"
              />
            ) : (
              <div className="grid items-start gap-5 md:grid-cols-[340px_1fr] lg:grid-cols-[400px_1fr]">
                {/* Left Column: Independently Scrollable Compact Single-Column Match List */}
                <div className="comic-card bg-[#FFFDF5] p-3">
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
                      Match Feed ({filteredMatches.length})
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-400">
                      Scroll list &darr;
                    </span>
                  </div>

                  <div className="comic-scroll max-h-[540px] space-y-2.5 overflow-y-auto pr-1.5">
                    {filteredMatches.map((match) => (
                      <MatchFeedRow
                        key={match.id}
                        match={match}
                        selected={selectedMatch?.id === match.id}
                        onSelect={() => setSelectedMatchId(match.id)}
                      />
                    ))}
                  </div>
                </div>

                {/* Right Column: Live Match Spotlight Preview */}
                <div className="min-w-0">
                  {selectedMatch && (
                    <MatchSpotlightPanel
                      match={selectedMatch}
                      onLiveMatchUpdate={handleLiveMatchUpdate}
                    />
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Public Competitions Grid */}
          <section id="public-leagues" aria-labelledby="public-leagues-heading" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-[2.5px] border-slate-900 bg-[#38BDF8] text-slate-900 shadow-[3px_3px_0px_0px_#0f172a]">
                  <Trophy className="h-5 w-5 stroke-[2.5]" />
                </span>
                <h2 id="public-leagues-heading" className="font-display text-2xl font-bold text-slate-900">
                  Public Competitions
                </h2>
              </div>
              <span className="comic-pill bg-[#E0F2FE] px-3 py-1 text-xs text-slate-900">
                {publicCompetitions.length} {publicCompetitions.length === 1 ? 'League' : 'Leagues'}
              </span>
            </div>

            {publicCompetitions.length === 0 ? (
              <EmptyStickerCard
                icon={<Trophy className="h-7 w-7 stroke-[2.5] text-slate-900" />}
                title="No public leagues yet"
                description="Sign in and launch the very first public tournament!"
                action={
                  <Link
                    to="/dashboard"
                    className="comic-btn inline-flex items-center gap-2 bg-[#22C55E] px-5 py-2.5 text-sm text-slate-900"
                  >
                    Open Organizer Dashboard
                  </Link>
                }
              />
            ) : (
              <>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleCompetitions.map((comp) => (
                    <Link
                      key={comp.id}
                      to={`/competitions/${comp.id}`}
                      className="group comic-card flex flex-col justify-between p-5 transition-all duration-150 hover:-translate-y-1 hover:shadow-[6px_7px_0px_0px_#0f172a] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                    >
                      <div>
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <SportSticker sport={comp.sportType} />
                          <CompetitionStatusBadge status={comp.status} />
                          <VisibilityBadge visibility={comp.visibility} />
                        </div>
                        <h3 className="font-display text-xl font-bold text-slate-900 group-hover:text-[#0284C7] transition-colors">
                          {comp.name}
                        </h3>
                        <p className="mt-1 text-xs font-bold text-slate-500">
                          Organized by <span className="text-slate-800">@{comp.createdByUsername}</span>
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t-2 border-dashed border-slate-200 pt-3">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold">
                          <span className="rounded-lg border-2 border-slate-900 bg-[#DCFCE7] px-2 py-0.5">
                            W {comp.pointsPerWin}
                          </span>
                          <span className="rounded-lg border-2 border-slate-900 bg-[#FEF9C3] px-2 py-0.5">
                            D {comp.pointsPerDraw}
                          </span>
                          <span className="rounded-lg border-2 border-slate-900 bg-[#FFE4E6] px-2 py-0.5">
                            L {comp.pointsPerLoss}
                          </span>
                        </div>
                        <ArrowRight className="h-5 w-5 stroke-[2.5] text-slate-900 transition-transform group-hover:translate-x-1" />
                      </div>
                    </Link>
                  ))}
                </div>

                {publicCompetitions.length > INITIAL_COMPETITIONS_LIMIT && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAllCompetitions((prev) => !prev)}
                      className="comic-btn inline-flex items-center gap-2 bg-[#FFD43B] px-5 py-2.5 text-sm text-slate-900"
                    >
                      {showAllCompetitions ? (
                        <>
                          <ChevronUp className="h-4 w-4 stroke-[2.5]" />
                          Show Fewer Leagues
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-4 w-4 stroke-[2.5]" />
                          Show All {publicCompetitions.length} Public Leagues
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
