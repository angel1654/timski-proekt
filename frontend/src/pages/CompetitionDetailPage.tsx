import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import axios from 'axios';
import {
  competitionsApi,
  matchesApi,
  standingsApi,
  teamsApi,
} from '../api/endpoints';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useStompSubscription } from '../hooks/useStompSubscription';
import {
  getCompetitionAccessCode,
  saveCompetitionAccessCode,
  saveMatchAccessCode,
} from '../lib/accessCodeStorage';
import { toBackendLocalDateTime } from '../lib/formatters';
import type {
  CompetitionResponse,
  MatchResponse,
  MatchStatus,
  StandingResponse,
  TeamResponse,
} from '../types/api';
import {
  CompetitionStatusBadge,
  SportSticker,
  TeamAvatar,
  VisibilityBadge,
  WsStatusBadge,
} from '../components/SportBadges';
import { MatchCard } from '../components/MatchCard';
import {
  BouncyLoader,
  ComicModal,
  EmptyStickerCard,
  InlineAlert,
} from '../components/CartoonFeedback';

type CompTab = 'standings' | 'matches';
type MatchFilter = 'ALL' | MatchStatus;

export function CompetitionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const competitionId = Number(id);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const urlCode = searchParams.get('code')?.trim().toUpperCase() || null;
  const effectiveAccessCode = useMemo(() => {
    if (!Number.isFinite(competitionId)) return null;
    return urlCode || getCompetitionAccessCode(competitionId);
  }, [competitionId, urlCode]);

  const [competition, setCompetition] = useState<CompetitionResponse | null>(null);
  const [standings, setStandings] = useState<StandingResponse[]>([]);
  const [matches, setMatches] = useState<MatchResponse[]>([]);
  const [myTeams, setMyTeams] = useState<TeamResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsAccessCode, setNeedsAccessCode] = useState(false);
  const [unlockCodeInput, setUnlockCodeInput] = useState('');

  const [activeTab, setActiveTab] = useState<CompTab>('standings');
  const [matchFilter, setMatchFilter] = useState<MatchFilter>('ALL');

  // Creator actions state
  const [registerTeamCode, setRegisterTeamCode] = useState('');
  const [registeringTeam, setRegisteringTeam] = useState(false);
  const [startingComp, setStartingComp] = useState(false);
  const [doubleRoundRobin, setDoubleRoundRobin] = useState(false);
  const [generatingFixtures, setGeneratingFixtures] = useState(false);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [completingComp, setCompletingComp] = useState(false);
  const [deleteCompModalOpen, setDeleteCompModalOpen] = useState(false);
  const [deletingComp, setDeletingComp] = useState(false);

  // Schedule manual match modal state
  const [matchModalOpen, setMatchModalOpen] = useState(false);
  const [homeTeamCode, setHomeTeamCode] = useState('');
  const [awayTeamCode, setAwayTeamCode] = useState('');
  const [scorekeeperUsername, setScorekeeperUsername] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [creatingMatch, setCreatingMatch] = useState(false);

  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (urlCode && Number.isFinite(competitionId)) {
      saveCompetitionAccessCode(competitionId, urlCode);
    }
  }, [competitionId, urlCode]);

  const loadCompetitionData = useCallback(async () => {
    if (!Number.isFinite(competitionId)) {
      setError('Invalid competition ID.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setNeedsAccessCode(false);

    try {
      const [compData, standingsData, matchesData] = await Promise.all([
        competitionsApi.getById(competitionId, effectiveAccessCode),
        standingsApi.getByCompetitionId(competitionId, effectiveAccessCode),
        matchesApi.getByCompetitionId(competitionId, effectiveAccessCode),
      ]);

      setCompetition(compData);
      setStandings(standingsData);
      setMatches(matchesData);

      const codeToStore = effectiveAccessCode || compData.accessCode;
      if (compData.visibility === 'PRIVATE' && codeToStore) {
        saveCompetitionAccessCode(compData.id, codeToStore);
        matchesData.forEach((m) => saveMatchAccessCode(m.id, codeToStore));
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 403) {
        setNeedsAccessCode(true);
      } else {
        setError(extractApiError(err, 'Failed to load competition.'));
      }
    } finally {
      setLoading(false);
    }
  }, [competitionId, effectiveAccessCode]);

  useEffect(() => {
    void loadCompetitionData();
  }, [loadCompetitionData]);

  const isCreator = Boolean(
    isAuthenticated && user && competition && user.id === competition.createdByUserId
  );

  // Load creator's own teams for quick-pick registration while in DRAFT
  useEffect(() => {
    if (!isCreator || competition?.status !== 'DRAFT') return;
    teamsApi
      .getMy()
      .then(setMyTeams)
      .catch(() => {
        // non-blocking
      });
  }, [isCreator, competition?.status]);

  // Live STOMP standings subscription
  const handleStandingsUpdate = useCallback(
    (updatedStandings: StandingResponse[]) => {
      setStandings(updatedStandings);
      toast.info('League standings updated live!');
    },
    [toast]
  );

  const wsStatus = useStompSubscription<StandingResponse[]>(
    competition ? `/topic/competitions/${competition.id}/standings` : null,
    handleStandingsUpdate,
    Boolean(competition)
  );

  const shareCode = competition?.accessCode || effectiveAccessCode || null;

  const handleCopy = async (text: string, key: 'code' | 'link', label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} copied to clipboard!`);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const handleUnlockSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = unlockCodeInput.trim().toUpperCase();
    if (!clean) return;
    saveCompetitionAccessCode(competitionId, clean);
    setSearchParams({ code: clean });
  };

  const handleRegisterTeam = async (e: FormEvent) => {
    e.preventDefault();
    const clean = registerTeamCode.trim().toUpperCase();
    if (!clean || !competition) return;

    setRegisteringTeam(true);
    try {
      const added = await standingsApi.registerTeam(competition.id, { teamCode: clean });
      setStandings((prev) => [...prev, added]);
      setRegisterTeamCode('');
      toast.success(`Registered ${added.teamName} (${added.teamCode})!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to register team.'));
    } finally {
      setRegisteringTeam(false);
    }
  };

  const handleStartCompetition = async () => {
    if (!competition) return;
    setStartingComp(true);
    try {
      const updated = await competitionsApi.start(competition.id);
      setCompetition(updated);
      toast.success(`${updated.name} is now ACTIVE! Time to generate fixtures!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Could not start competition.'));
    } finally {
      setStartingComp(false);
    }
  };

  const handleGenerateFixtures = async () => {
    if (!competition) return;
    setGeneratingFixtures(true);
    try {
      const generated = await matchesApi.generateFixtures(competition.id, {
        doubleRoundRobin,
      });
      setMatches(generated);
      if (competition.visibility === 'PRIVATE' && shareCode) {
        generated.forEach((m) => saveMatchAccessCode(m.id, shareCode));
      }
      setActiveTab('matches');
      toast.success(`Generated ${generated.length} Round-Robin fixtures!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to generate fixtures.'));
    } finally {
      setGeneratingFixtures(false);
    }
  };

  const handleCreateManualMatch = async (e: FormEvent) => {
    e.preventDefault();
    if (!competition) return;
    setCreatingMatch(true);
    try {
      const created = await matchesApi.create({
        competitionId: competition.id,
        homeTeamCode,
        awayTeamCode,
        scorekeeperUsername: scorekeeperUsername.trim() || null,
        scheduledAt: toBackendLocalDateTime(scheduledAt),
      });
      setMatches((prev) => [...prev, created]);
      if (competition.visibility === 'PRIVATE' && shareCode) {
        saveMatchAccessCode(created.id, shareCode);
      }
      setMatchModalOpen(false);
      setHomeTeamCode('');
      setAwayTeamCode('');
      setScorekeeperUsername('');
      setScheduledAt('');
      setActiveTab('matches');
      toast.success(`Scheduled ${created.homeTeamName} vs ${created.awayTeamName}!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to schedule match.'));
    } finally {
      setCreatingMatch(false);
    }
  };

  const handleCompleteCompetition = async () => {
    if (!competition) return;
    setCompletingComp(true);
    try {
      const updated = await competitionsApi.complete(competition.id);
      setCompetition(updated);
      setCompleteModalOpen(false);
      toast.success(`${updated.name} marked as COMPLETED!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to complete competition.'));
    } finally {
      setCompletingComp(false);
    }
  };

  const handleDeleteCompetition = async () => {
    if (!competition) return;
    setDeletingComp(true);
    try {
      await competitionsApi.delete(competition.id);
      setDeleteCompModalOpen(false);
      toast.success(`Deleted "${competition.name}".`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete competition.'));
    } finally {
      setDeletingComp(false);
    }
  };

  const filteredMatches =
    matchFilter === 'ALL' ? matches : matches.filter((m) => m.status === matchFilter);

  const registeredTeamCodes = useMemo(
    () => new Set(standings.map((s) => s.teamCode)),
    [standings]
  );

  if (loading) {
    return <BouncyLoader label="Loading league locker room..." />;
  }

  if (needsAccessCode) {
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="comic-card overflow-hidden">
          <div className="border-b-[3px] border-slate-900 bg-[#E9D5FF] px-6 py-5">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-[#A855F7] px-3 py-0.5 text-xs font-extrabold text-white">
              <KeyRound className="h-3.5 w-3.5 stroke-[2.5]" />
              Private Competition
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Access Code Required
            </h1>
            <p className="mt-1 text-sm font-bold text-slate-700">
              This league is private. Enter the 6-character spectator code to view standings and matches.
            </p>
          </div>
          <form onSubmit={handleUnlockSubmit} className="space-y-4 p-6">
            <input
              type="text"
              required
              value={unlockCodeInput}
              onChange={(e) => setUnlockCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. A1B2C3"
              className="comic-input font-display w-full px-4 py-3 text-center text-xl font-bold tracking-[0.2em] uppercase"
            />
            <button
              type="submit"
              className="comic-btn w-full bg-[#A855F7] px-4 py-3 text-base text-white"
            >
              Unlock Competition
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="comic-btn w-full bg-white px-4 py-2.5 text-sm text-slate-900"
            >
              Back to Match Center
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (error || !competition) {
    return (
      <div className="space-y-4 py-8">
        <InlineAlert message={error || 'Competition not found.'} />
        <Link to="/" className="comic-btn inline-flex items-center gap-2 bg-white px-4 py-2.5 text-sm">
          <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
          Back to Match Center
        </Link>
      </div>
    );
  }

  const spectatorLink =
    shareCode && competition.visibility === 'PRIVATE'
      ? `${window.location.origin}/competitions/${competition.id}?code=${encodeURIComponent(shareCode)}`
      : null;

  return (
    <div className="space-y-7 pb-14">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          className="comic-btn inline-flex items-center gap-1.5 bg-white px-3.5 py-1.5 text-xs text-slate-900"
        >
          <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
          Back to Match Center
        </Link>

        {isCreator && (competition.status === 'DRAFT' || competition.status === 'COMPLETED') && (
          <button
            type="button"
            onClick={() => setDeleteCompModalOpen(true)}
            className="comic-btn inline-flex items-center gap-1.5 bg-[#FFE4E6] px-3.5 py-1.5 text-xs text-slate-900 hover:bg-[#FF4D6D] hover:text-white"
          >
            <Trash2 className="h-4 w-4 stroke-[2.5]" />
            Delete Competition
          </button>
        )}
      </div>

      {/* Colorful Banner Header */}
      <section className="comic-card overflow-hidden bg-gradient-to-br from-[#BAE6FD] via-[#FFFBF0] to-[#FEF08A] p-6 sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <SportSticker sport={competition.sportType} size="md" />
              <CompetitionStatusBadge status={competition.status} />
              <VisibilityBadge visibility={competition.visibility} />
              <WsStatusBadge status={wsStatus} />
            </div>

            <h1 className="font-display text-3xl font-bold text-slate-900 sm:text-4xl">
              {competition.name}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-sm font-bold text-slate-700">
              <span>
                Organizer: <strong className="text-slate-900">@{competition.createdByUsername}</strong>
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5">
                Points:
                <span className="rounded-lg border-2 border-slate-900 bg-[#DCFCE7] px-2 py-0.5 text-xs font-extrabold">
                  Win {competition.pointsPerWin}
                </span>
                <span className="rounded-lg border-2 border-slate-900 bg-[#FEF9C3] px-2 py-0.5 text-xs font-extrabold">
                  Draw {competition.pointsPerDraw}
                </span>
                <span className="rounded-lg border-2 border-slate-900 bg-[#FFE4E6] px-2 py-0.5 text-xs font-extrabold">
                  Loss {competition.pointsPerLoss}
                </span>
              </span>
            </div>
          </div>

          {/* Creator Private Share Box */}
          {isCreator && competition.visibility === 'PRIVATE' && competition.accessCode && (
            <div className="comic-card-sm shrink-0 bg-[#F3E8FF] p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-purple-900">
                Private Access Code
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="font-display rounded-xl border-2 border-slate-900 bg-white px-3 py-1 text-xl font-bold tracking-[0.18em] text-slate-900">
                  {competition.accessCode}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(competition.accessCode!, 'code', 'Access code')
                  }
                  className="comic-btn inline-flex items-center gap-1 bg-[#FFD43B] px-3 py-1.5 text-xs text-slate-900"
                >
                  {copiedKey === 'code' ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 stroke-[2.5]" />
                  )}
                  Copy
                </button>
              </div>
              {spectatorLink && (
                <button
                  type="button"
                  onClick={() => void handleCopy(spectatorLink, 'link', 'Spectator link')}
                  className="comic-btn mt-2.5 flex w-full items-center justify-center gap-1.5 bg-[#A855F7] px-3 py-2 text-xs text-white"
                >
                  {copiedKey === 'link' ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5 stroke-[2.5]" />
                  )}
                  Copy Spectator Link
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Creator Management Panel */}
      {isCreator && competition.status !== 'COMPLETED' && (
        <section className="comic-card bg-[#FFFDF2] p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="comic-pill bg-[#FFD43B] px-3 py-0.5 text-xs text-slate-900">
                Organizer Controls
              </span>
              <h2 className="font-display mt-2 text-xl font-bold text-slate-900">
                {competition.status === 'DRAFT'
                  ? 'Register Teams & Kick Off the League'
                  : 'Manage Fixtures & League Lifecycle'}
              </h2>
            </div>
          </div>

          {competition.status === 'DRAFT' ? (
            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
              <div className="space-y-3">
                <form onSubmit={handleRegisterTeam} className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    required
                    value={registerTeamCode}
                    onChange={(e) => setRegisterTeamCode(e.target.value.toUpperCase())}
                    placeholder="Enter 6-char Team Code (e.g. X9K2P1)"
                    className="comic-input font-display flex-1 px-4 py-2.5 text-sm font-bold tracking-wider uppercase"
                  />
                  <button
                    type="submit"
                    disabled={registeringTeam || !registerTeamCode.trim()}
                    className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#38BDF8] px-4 py-2.5 text-sm text-slate-900"
                  >
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                    {registeringTeam ? 'Adding...' : 'Register Team'}
                  </button>
                </form>

                {myTeams.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Quick-pick from your teams:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {myTeams.map((t) => {
                        const alreadyIn = registeredTeamCodes.has(t.teamCode);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            disabled={alreadyIn}
                            onClick={() => setRegisterTeamCode(t.teamCode)}
                            className={`comic-pill px-3 py-1 text-xs transition-transform ${
                              alreadyIn
                                ? 'bg-slate-100 text-slate-400 line-through'
                                : 'bg-white text-slate-900 hover:bg-[#FEF9C3] cursor-pointer'
                            }`}
                          >
                            {t.name} ({t.teamCode})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="comic-card-sm flex flex-col justify-between bg-[#DCFCE7] p-4">
                <div>
                  <p className="font-display text-base font-bold text-slate-900">
                    Ready to launch?
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-slate-700">
                    {standings.length < 2
                      ? `Register at least 2 teams to start (${standings.length}/2 registered).`
                      : `${standings.length} teams locked in! Starting unlocks fixture generation.`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={startingComp || standings.length < 2}
                  onClick={handleStartCompetition}
                  className="comic-btn mt-3 flex w-full items-center justify-center gap-2 bg-[#22C55E] px-4 py-2.5 text-sm text-slate-900"
                >
                  <Play className="h-4 w-4 stroke-[2.5]" />
                  {startingComp ? 'Starting...' : 'Start Competition'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {/* Generate Round-Robin Fixtures */}
              <div className="comic-card-sm flex flex-col justify-between bg-[#E0F2FE] p-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Round-Robin Fixtures
                  </h3>
                  <p className="mt-1 text-xs font-bold text-slate-700">
                    Auto-generate balanced matchups using the Circle Method (handles odd teams with BYEs).
                  </p>
                  <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-extrabold text-slate-900">
                    <input
                      type="checkbox"
                      checked={doubleRoundRobin}
                      onChange={(e) => setDoubleRoundRobin(e.target.checked)}
                      className="h-4 w-4 rounded border-2 border-slate-900 accent-[#A855F7]"
                    />
                    Double Round-Robin (Home & Away)
                  </label>
                </div>
                <button
                  type="button"
                  disabled={generatingFixtures || matches.length > 0}
                  onClick={handleGenerateFixtures}
                  className="comic-btn mt-3 flex w-full items-center justify-center gap-1.5 bg-[#38BDF8] px-3.5 py-2.5 text-xs sm:text-sm text-slate-900"
                >
                  <Shuffle className="h-4 w-4 stroke-[2.5]" />
                  {matches.length > 0
                    ? 'Fixtures Already Exist'
                    : generatingFixtures
                      ? 'Generating...'
                      : 'Generate Fixtures'}
                </button>
              </div>

              {/* Schedule Manual Match */}
              <div className="comic-card-sm flex flex-col justify-between bg-[#FEF9C3] p-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Schedule Manual Match
                  </h3>
                  <p className="mt-1 text-xs font-bold text-slate-700">
                    Pick two registered teams, optionally assign a scorekeeper username and kickoff time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (standings.length >= 2) {
                      setHomeTeamCode(standings[0].teamCode);
                      setAwayTeamCode(standings[1].teamCode);
                    }
                    setMatchModalOpen(true);
                  }}
                  className="comic-btn mt-3 flex w-full items-center justify-center gap-1.5 bg-[#FFD43B] px-3.5 py-2.5 text-xs sm:text-sm text-slate-900"
                >
                  <CalendarPlus className="h-4 w-4 stroke-[2.5]" />
                  Schedule Match
                </button>
              </div>

              {/* Complete Competition */}
              <div className="comic-card-sm flex flex-col justify-between bg-[#F3E8FF] p-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Crown the Champion
                  </h3>
                  <p className="mt-1 text-xs font-bold text-slate-700">
                    All matches wrapped up? Transition this league to COMPLETED status.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCompleteModalOpen(true)}
                  className="comic-btn mt-3 flex w-full items-center justify-center gap-1.5 bg-[#A855F7] px-3.5 py-2.5 text-xs sm:text-sm text-white"
                >
                  <CheckCircle2 className="h-4 w-4 stroke-[2.5]" />
                  Complete Competition
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Tabs: Standings & Matches */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('standings')}
          className={`comic-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm sm:text-base ${
            activeTab === 'standings'
              ? 'bg-[#FFD43B] text-slate-900'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Trophy className="h-4 w-4 stroke-[2.5]" />
          Standings ({standings.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('matches')}
          className={`comic-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm sm:text-base ${
            activeTab === 'matches'
              ? 'bg-[#38BDF8] text-slate-900'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Users className="h-4 w-4 stroke-[2.5]" />
          Matches ({matches.length})
        </button>
      </div>

      {activeTab === 'standings' ? (
        standings.length === 0 ? (
          <EmptyStickerCard
            icon={<Users className="h-7 w-7 stroke-[2.5] text-slate-900" />}
            title="No teams registered yet"
            description="Once the organizer registers teams into this competition, the live standings table will appear here!"
          />
        ) : (
          <div className="comic-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b-[3px] border-slate-900 bg-[#FFD43B] font-display text-xs uppercase tracking-wider text-slate-900 sm:text-sm">
                    <th className="px-4 py-3.5 text-center">#</th>
                    <th className="px-4 py-3.5">Team</th>
                    <th className="px-3 py-3.5 text-center">P</th>
                    <th className="px-3 py-3.5 text-center">W</th>
                    <th className="px-3 py-3.5 text-center">D</th>
                    <th className="px-3 py-3.5 text-center">L</th>
                    <th className="px-3 py-3.5 text-center">GF</th>
                    <th className="px-3 py-3.5 text-center">GA</th>
                    <th className="px-3 py-3.5 text-center">GD</th>
                    <th className="px-4 py-3.5 text-center">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-200 text-sm font-bold">
                  {standings.map((row, idx) => {
                    const rank = idx + 1;
                    const rankPill =
                      rank === 1
                        ? 'bg-[#FFD43B] text-slate-900'
                        : rank === 2
                          ? 'bg-[#E2E8F0] text-slate-900'
                          : rank === 3
                            ? 'bg-[#FDBA74] text-slate-900'
                            : 'bg-white text-slate-700';

                    return (
                      <tr
                        key={row.id}
                        className={idx % 2 === 0 ? 'bg-white' : 'bg-[#FFFDF5]'}
                      >
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`font-display inline-flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 text-sm font-bold shadow-[2px_2px_0px_0px_#0f172a] ${rankPill}`}
                          >
                            {rank}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <TeamAvatar name={row.teamName} seed={row.teamId} size="sm" />
                            <div>
                              <p className="font-display text-base font-bold text-slate-900">
                                {row.teamName}
                              </p>
                              <p className="text-[11px] font-extrabold tracking-wider text-slate-500">
                                {row.teamCode}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-center text-slate-800">{row.matchesPlayed}</td>
                        <td className="px-3 py-3.5 text-center text-[#16A34A]">{row.wins}</td>
                        <td className="px-3 py-3.5 text-center text-slate-600">{row.draws}</td>
                        <td className="px-3 py-3.5 text-center text-[#E11D48]">{row.losses}</td>
                        <td className="px-3 py-3.5 text-center text-slate-700">{row.goalsFor}</td>
                        <td className="px-3 py-3.5 text-center text-slate-700">{row.goalsAgainst}</td>
                        <td className="px-3 py-3.5 text-center">
                          <span
                            className={
                              row.goalDifference > 0
                                ? 'text-[#16A34A]'
                                : row.goalDifference < 0
                                  ? 'text-[#E11D48]'
                                  : 'text-slate-600'
                            }
                          >
                            {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="font-display inline-flex min-w-[2.5rem] items-center justify-center rounded-xl border-2 border-slate-900 bg-[#34D399] px-2.5 py-1 text-base font-bold text-slate-900 shadow-[2px_2px_0px_0px_#0f172a]">
                            {row.points}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'LIVE', 'PAUSED', 'SCHEDULED', 'FINISHED'] as MatchFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setMatchFilter(status)}
                className={`comic-btn px-3.5 py-1.5 text-xs ${
                  matchFilter === status
                    ? status === 'LIVE'
                      ? 'bg-[#FF4D6D] text-white'
                      : 'bg-[#FFD43B] text-slate-900'
                    : 'bg-white text-slate-900'
                }`}
              >
                {status === 'ALL' ? 'All Fixtures' : status}
              </button>
            ))}
          </div>

          {filteredMatches.length === 0 ? (
            <EmptyStickerCard
              icon={<CalendarPlus className="h-7 w-7 stroke-[2.5] text-slate-900" />}
              title="No matches yet"
              description="Generate Round-Robin fixtures or schedule a manual match once the competition is ACTIVE."
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {filteredMatches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  accessCode={competition.visibility === 'PRIVATE' ? shareCode : null}
                  highlightLive
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Schedule Manual Match Modal */}
      <ComicModal
        open={matchModalOpen}
        title="Schedule Manual Match"
        onClose={() => setMatchModalOpen(false)}
        accentClass="bg-[#FFD43B]"
      >
        <form onSubmit={handleCreateManualMatch} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Home Team
            </label>
            <select
              required
              value={homeTeamCode}
              onChange={(e) => setHomeTeamCode(e.target.value)}
              className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
            >
              <option value="">Select home team...</option>
              {standings.map((s) => (
                <option key={s.teamId} value={s.teamCode}>
                  {s.teamName} ({s.teamCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Away Team
            </label>
            <select
              required
              value={awayTeamCode}
              onChange={(e) => setAwayTeamCode(e.target.value)}
              className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
            >
              <option value="">Select away team...</option>
              {standings.map((s) => (
                <option key={s.teamId} value={s.teamCode}>
                  {s.teamName} ({s.teamCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Scorekeeper Username <span className="text-xs font-bold text-slate-500">(optional)</span>
            </label>
            <input
              type="text"
              value={scorekeeperUsername}
              onChange={(e) => setScorekeeperUsername(e.target.value)}
              placeholder="e.g. ref_sarah"
              className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Kickoff Date & Time <span className="text-xs font-bold text-slate-500">(optional)</span>
            </label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setMatchModalOpen(false)}
              className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingMatch}
              className="comic-btn bg-[#22C55E] px-5 py-2 text-sm text-slate-900"
            >
              {creatingMatch ? 'Scheduling...' : 'Create Match'}
            </button>
          </div>
        </form>
      </ComicModal>

      {/* Complete Competition Confirmation Modal */}
      <ComicModal
        open={completeModalOpen}
        title="Complete Competition?"
        onClose={() => setCompleteModalOpen(false)}
        accentClass="bg-[#E9D5FF]"
      >
        <div className="space-y-4">
          <p className="text-sm font-bold text-slate-700">
            Are you sure you want to mark <strong className="text-slate-900">{competition.name}</strong> as{' '}
            <strong className="text-[#7E22CE]">COMPLETED</strong>? You will no longer be able to generate or schedule new league matches.
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setCompleteModalOpen(false)}
              className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
            >
              Not Yet
            </button>
            <button
              type="button"
              disabled={completingComp}
              onClick={handleCompleteCompetition}
              className="comic-btn bg-[#A855F7] px-5 py-2 text-sm text-white"
            >
              {completingComp ? 'Completing...' : 'Yes, Complete League!'}
            </button>
          </div>
        </div>
      </ComicModal>
      {/* Delete Competition Confirmation Modal */}
      <ComicModal
        open={deleteCompModalOpen}
        title="Delete Competition?"
        onClose={() => setDeleteCompModalOpen(false)}
        accentClass="bg-[#FFE4E6]"
      >
        <div className="space-y-4">
          <p className="text-sm font-bold text-slate-700">
            Permanently delete <strong className="text-slate-900">{competition.name}</strong> along with all of its registered standings, matches, and play-by-play events? This cannot be undone.
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeleteCompModalOpen(false)}
              className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingComp}
              onClick={handleDeleteCompetition}
              className="comic-btn bg-[#FF4D6D] px-5 py-2 text-sm text-white"
            >
              {deletingComp ? 'Deleting...' : 'Yes, Delete Competition'}
            </button>
          </div>
        </div>
      </ComicModal>
    </div>
  );
}
