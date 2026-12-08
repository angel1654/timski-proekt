import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Copy,
  Flame,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  competitionsApi,
  matchesApi,
  playersApi,
  teamsApi,
} from '../api/endpoints';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { saveCompetitionAccessCode } from '../lib/accessCodeStorage';
import { toBackendLocalDateTime } from '../lib/formatters';
import type {
  CompetitionResponse,
  CompetitionVisibility,
  MatchResponse,
  MatchStatus,
  PlayerResponse,
  SportType,
  TeamResponse,
} from '../types/api';
import {
  CompetitionStatusBadge,
  SportSticker,
  TeamAvatar,
  VisibilityBadge,
} from '../components/SportBadges';
import { MatchFeedRow } from '../components/MatchFeedRow';
import { MatchSpotlightPanel } from '../components/MatchSpotlightPanel';
import {
  BouncyLoader,
  ComicModal,
  EmptyStickerCard,
  InlineAlert,
} from '../components/CartoonFeedback';

type DashTab = 'competitions' | 'teams' | 'matches';
type MatchFilter = 'ALL' | MatchStatus;

export function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<DashTab>('competitions');
  const [competitions, setCompetitions] = useState<CompetitionResponse[]>([]);
  const [teams, setTeams] = useState<TeamResponse[]>([]);
  const [matches, setMatches] = useState<MatchResponse[]>([]);

  // My Matches filters & split-pane state
  const [matchFilter, setMatchFilter] = useState<MatchFilter>('ALL');
  const [casualOnly, setCasualOnly] = useState(false);
  const [teamSearch, setTeamSearch] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Create Competition state
  const [compName, setCompName] = useState('');
  const [compSport, setCompSport] = useState<SportType>('FUTSAL');
  const [compVisibility, setCompVisibility] = useState<CompetitionVisibility>('PUBLIC');
  const [creatingComp, setCreatingComp] = useState(false);

  // Delete modals
  const [compToDelete, setCompToDelete] = useState<CompetitionResponse | null>(null);
  const [deletingComp, setDeletingComp] = useState(false);
  const [matchToDelete, setMatchToDelete] = useState<MatchResponse | null>(null);
  const [deletingMatch, setDeletingMatch] = useState(false);

  // Create Team state
  const [teamName, setTeamName] = useState('');
  const [creatingTeam, setCreatingTeam] = useState(false);

  // Roster Manager Modal state
  const [rosterTeam, setRosterTeam] = useState<TeamResponse | null>(null);
  const [rosterPlayers, setRosterPlayers] = useState<PlayerResponse[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [shirtNumber, setShirtNumber] = useState('');
  const [addingPlayer, setAddingPlayer] = useState(false);

  // Create Casual Match state
  const [casualModalOpen, setCasualModalOpen] = useState(false);
  const [homeTeamCode, setHomeTeamCode] = useState('');
  const [awayTeamCode, setAwayTeamCode] = useState('');
  const [casualSport, setCasualSport] = useState<SportType>('FUTSAL');
  const [scorekeeperUsername, setScorekeeperUsername] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [creatingMatch, setCreatingMatch] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [myComps, myTeams, myMatches] = await Promise.all([
        competitionsApi.getMy(),
        teamsApi.getMy(),
        matchesApi.getMy(),
      ]);
      setCompetitions(myComps);
      setTeams(myTeams);
      setMatches(myMatches);

      myComps.forEach((c) => {
        if (c.visibility === 'PRIVATE' && c.accessCode) {
          saveCompetitionAccessCode(c.id, c.accessCode);
        }
      });
    } catch (err) {
      setError(extractApiError(err, 'Failed to load your dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const filteredMatches = useMemo(() => {
    const query = teamSearch.trim().toLowerCase();
    return matches.filter((m) => {
      const statusOk = matchFilter === 'ALL' || m.status === matchFilter;
      const casualOk = !casualOnly || m.competitionId === null;
      const searchOk =
        !query ||
        m.homeTeamName.toLowerCase().includes(query) ||
        m.awayTeamName.toLowerCase().includes(query) ||
        (m.homeTeamCode && m.homeTeamCode.toLowerCase().includes(query)) ||
        (m.awayTeamCode && m.awayTeamCode.toLowerCase().includes(query));
      return statusOk && casualOk && searchOk;
    });
  }, [matches, matchFilter, casualOnly, teamSearch]);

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
    setMatches((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  }, []);

  const handleCopyCode = async (code: string, label: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`${label} ${code} copied!`);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const handleCreateCompetition = async (e: FormEvent) => {
    e.preventDefault();
    if (!compName.trim()) return;
    setCreatingComp(true);
    try {
      const created = await competitionsApi.create({
        name: compName.trim(),
        sportType: compSport,
        competitionVisibility: compVisibility,
      });
      if (created.visibility === 'PRIVATE' && created.accessCode) {
        saveCompetitionAccessCode(created.id, created.accessCode);
      }
      setCompetitions((prev) => [created, ...prev]);
      setCompName('');
      toast.success(`Created "${created.name}"!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to create competition.'));
    } finally {
      setCreatingComp(false);
    }
  };

  const handleConfirmDeleteCompetition = async () => {
    if (!compToDelete) return;
    setDeletingComp(true);
    try {
      await competitionsApi.delete(compToDelete.id);
      setCompetitions((prev) => prev.filter((c) => c.id !== compToDelete.id));
      setMatches((prev) => prev.filter((m) => m.competitionId !== compToDelete.id));
      toast.success(`Deleted "${compToDelete.name}".`);
      setCompToDelete(null);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete competition.'));
    } finally {
      setDeletingComp(false);
    }
  };

  const handleConfirmDeleteMatch = async () => {
    if (!matchToDelete) return;
    setDeletingMatch(true);
    try {
      await matchesApi.delete(matchToDelete.id);
      setMatches((prev) => prev.filter((m) => m.id !== matchToDelete.id));
      toast.success('Match deleted.');
      setMatchToDelete(null);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete match.'));
    } finally {
      setDeletingMatch(false);
    }
  };

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    setCreatingTeam(true);
    try {
      const created = await teamsApi.create({ name: teamName.trim() });
      setTeams((prev) => [created, ...prev]);
      setTeamName('');
      toast.success(`Team "${created.name}" created! Code: ${created.teamCode}`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to create team.'));
    } finally {
      setCreatingTeam(false);
    }
  };

  const openRosterModal = async (team: TeamResponse) => {
    setRosterTeam(team);
    setRosterPlayers([]);
    setPlayerName('');
    setShirtNumber('');
    setLoadingRoster(true);
    try {
      const players = await playersApi.getByTeamId(team.id);
      setRosterPlayers(players);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load team roster.'));
    } finally {
      setLoadingRoster(false);
    }
  };

  const handleAddPlayer = async (e: FormEvent) => {
    e.preventDefault();
    if (!rosterTeam || !playerName.trim()) return;

    const parsedShirt = shirtNumber.trim() === '' ? null : Number(shirtNumber);
    if (parsedShirt !== null && Number.isNaN(parsedShirt)) {
      toast.error('Shirt number must be a valid number.');
      return;
    }

    setAddingPlayer(true);
    try {
      const created = await playersApi.create({
        name: playerName.trim(),
        teamCode: rosterTeam.teamCode,
        shirtNumber: parsedShirt,
      });
      setRosterPlayers((prev) => [...prev, created]);
      setPlayerName('');
      setShirtNumber('');
      toast.success(`Added ${created.name} to ${rosterTeam.name}!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to add player.'));
    } finally {
      setAddingPlayer(false);
    }
  };

  const handleCreateCasualMatch = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingMatch(true);
    try {
      const created = await matchesApi.create({
        competitionId: null,
        homeTeamCode: homeTeamCode.trim().toUpperCase(),
        awayTeamCode: awayTeamCode.trim().toUpperCase(),
        sportType: casualSport,
        scorekeeperUsername: scorekeeperUsername.trim() || null,
        scheduledAt: toBackendLocalDateTime(scheduledAt),
      });
      setMatches((prev) => [created, ...prev]);
      setSelectedMatchId(created.id);
      setCasualModalOpen(false);
      setHomeTeamCode('');
      setAwayTeamCode('');
      setScorekeeperUsername('');
      setScheduledAt('');
      toast.success(`Casual match ${created.homeTeamName} vs ${created.awayTeamName} created!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to create casual match.'));
    } finally {
      setCreatingMatch(false);
    }
  };

  const canDeleteSelectedMatch = Boolean(
    user &&
      selectedMatch &&
      user.id === selectedMatch.createdById &&
      (selectedMatch.status === 'SCHEDULED' || selectedMatch.status === 'FINISHED')
  );

  return (
    <div className="space-y-8 pb-14">
      {/* Header Banner */}
      <section className="comic-card bg-gradient-to-r from-[#34D399] via-[#A7F3D0] to-[#FEF08A] p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="comic-pill bg-white px-3 py-0.5 text-xs text-slate-900">
              Organizer Hub
            </span>
            <h1 className="font-display mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">
              Hey, {user?.username}!
            </h1>
            <p className="mt-1 text-sm font-bold text-slate-800">
              Manage your leagues, build team rosters, and run live scoreboards.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="comic-card-sm bg-white px-4 py-2.5 text-center">
              <p className="font-display text-2xl font-bold text-slate-900">{competitions.length}</p>
              <p className="text-[11px] font-extrabold uppercase text-slate-500">Leagues</p>
            </div>
            <div className="comic-card-sm bg-white px-4 py-2.5 text-center">
              <p className="font-display text-2xl font-bold text-slate-900">{teams.length}</p>
              <p className="text-[11px] font-extrabold uppercase text-slate-500">Teams</p>
            </div>
            <div className="comic-card-sm bg-white px-4 py-2.5 text-center">
              <p className="font-display text-2xl font-bold text-slate-900">{matches.length}</p>
              <p className="text-[11px] font-extrabold uppercase text-slate-500">Matches</p>
            </div>
          </div>
        </div>
      </section>

      {error && <InlineAlert message={error} />}

      {/* Dashboard Tabs */}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('competitions')}
          className={`comic-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm sm:text-base ${
            activeTab === 'competitions'
              ? 'bg-[#FFD43B] text-slate-900'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Trophy className="h-4 w-4 stroke-[2.5]" />
          My Competitions ({competitions.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('teams')}
          className={`comic-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm sm:text-base ${
            activeTab === 'teams'
              ? 'bg-[#38BDF8] text-slate-900'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Shield className="h-4 w-4 stroke-[2.5]" />
          My Teams ({teams.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('matches')}
          className={`comic-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm sm:text-base ${
            activeTab === 'matches'
              ? 'bg-[#FF8C1A] text-slate-900'
              : 'bg-white text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Flame className="h-4 w-4 stroke-[2.5]" />
          My Matches ({matches.length})
        </button>
      </div>

      {loading ? (
        <BouncyLoader label="Loading your organizer stats..." />
      ) : activeTab === 'competitions' ? (
        <div className="space-y-6">
          {/* Create Competition Form */}
          <form
            onSubmit={handleCreateCompetition}
            className="comic-card grid gap-4 bg-[#FFFDF2] p-5 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_auto] lg:items-end"
          >
            <div>
              <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Competition Name
              </label>
              <input
                type="text"
                required
                value={compName}
                onChange={(e) => setCompName(e.target.value)}
                placeholder="e.g. Friday Night Futsal Cup"
                className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Sport
              </label>
              <select
                value={compSport}
                onChange={(e) => setCompSport(e.target.value as SportType)}
                className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
              >
                <option value="FUTSAL">Futsal (W3 / D1 / L0)</option>
                <option value="BASKETBALL">Basketball (W2 / D0 / L1)</option>
                <option value="HANDBALL">Handball (W3 / D1 / L0)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Visibility
              </label>
              <select
                value={compVisibility}
                onChange={(e) => setCompVisibility(e.target.value as CompetitionVisibility)}
                className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
              >
                <option value="PUBLIC">Public (Listed)</option>
                <option value="PRIVATE">Private (Access Code)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={creatingComp}
              className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#22C55E] px-5 py-2.5 text-sm text-slate-900"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              {creatingComp ? 'Creating...' : 'Create League'}
            </button>
          </form>

          {competitions.length === 0 ? (
            <EmptyStickerCard
              icon={<Trophy className="h-7 w-7 stroke-[2.5] text-slate-900" />}
              title="No competitions yet"
              description="Use the form above to spin up your first Public or Private tournament!"
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {competitions.map((comp) => {
                const canDeleteComp = comp.status === 'DRAFT' || comp.status === 'COMPLETED';
                const compUrl =
                  comp.visibility === 'PRIVATE' && comp.accessCode
                    ? `/competitions/${comp.id}?code=${encodeURIComponent(comp.accessCode)}`
                    : `/competitions/${comp.id}`;

                return (
                  <div
                    key={comp.id}
                    className="comic-card flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <SportSticker sport={comp.sportType} />
                        <CompetitionStatusBadge status={comp.status} />
                        <VisibilityBadge visibility={comp.visibility} />
                      </div>
                      <Link
                        to={compUrl}
                        className="font-display block text-xl font-bold text-slate-900 hover:text-[#0284C7]"
                      >
                        {comp.name}
                      </Link>

                      {comp.visibility === 'PRIVATE' && comp.accessCode && (
                        <div className="mt-3 flex items-center gap-2">
                          <span className="font-display rounded-lg border-2 border-slate-900 bg-[#F3E8FF] px-2.5 py-0.5 text-xs font-bold tracking-widest">
                            CODE: {comp.accessCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(comp.accessCode!, 'Access code')}
                            className="comic-btn inline-flex items-center gap-1 bg-white px-2 py-0.5 text-xs"
                          >
                            {copiedCode === comp.accessCode ? (
                              <Check className="h-3 w-3 stroke-[2.5]" />
                            ) : (
                              <Copy className="h-3 w-3 stroke-[2.5]" />
                            )}
                            Copy
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t-2 border-dashed border-slate-200 pt-3">
                      <span className="text-xs font-extrabold text-slate-500">
                        W {comp.pointsPerWin} • D {comp.pointsPerDraw} • L {comp.pointsPerLoss}
                      </span>
                      <div className="flex items-center gap-2">
                        {canDeleteComp && (
                          <button
                            type="button"
                            onClick={() => setCompToDelete(comp)}
                            title="Delete competition"
                            aria-label={`Delete ${comp.name}`}
                            className="comic-btn inline-flex items-center justify-center bg-[#FFE4E6] p-1.5 text-slate-900 hover:bg-[#FF4D6D] hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5 stroke-[2.5]" />
                          </button>
                        )}
                        <Link
                          to={compUrl}
                          className="comic-btn inline-flex items-center gap-1 bg-[#FFD43B] px-3 py-1.5 text-xs text-slate-900"
                        >
                          Manage
                          <ArrowRight className="h-3.5 w-3.5 stroke-[2.5]" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'teams' ? (
        <div className="space-y-6">
          {/* Create Team Form */}
          <form
            onSubmit={handleCreateTeam}
            className="comic-card flex flex-col gap-3 bg-[#F0F9FF] p-5 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700">
                New Team Name
              </label>
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Thunder Bolts FC"
                className="comic-input w-full px-4 py-2.5 text-sm font-bold"
              />
            </div>
            <button
              type="submit"
              disabled={creatingTeam}
              className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#38BDF8] px-5 py-2.5 text-sm text-slate-900"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              {creatingTeam ? 'Creating...' : 'Create Team'}
            </button>
          </form>

          {teams.length === 0 ? (
            <EmptyStickerCard
              icon={<Shield className="h-7 w-7 stroke-[2.5] text-slate-900" />}
              title="No teams created yet"
              description="Create your first team above to get a shareable 6-character team code and manage players."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {teams.map((team) => (
                <div key={team.id} className="comic-card flex flex-col justify-between p-5">
                  <div className="flex items-start gap-3">
                    <TeamAvatar name={team.name} seed={team.id} size="md" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display truncate text-xl font-bold text-slate-900">
                        {team.name}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="font-display rounded-xl border-2 border-slate-900 bg-[#FEF9C3] px-2.5 py-0.5 text-xs font-bold tracking-widest">
                          {team.teamCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyCode(team.teamCode, 'Team code')}
                          className="comic-btn inline-flex items-center gap-1 bg-white px-2.5 py-0.5 text-xs text-slate-900"
                        >
                          {copiedCode === team.teamCode ? (
                            <Check className="h-3 w-3 stroke-[2.5]" />
                          ) : (
                            <Copy className="h-3 w-3 stroke-[2.5]" />
                          )}
                          Copy
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 border-t-2 border-dashed border-slate-200 pt-3">
                    <button
                      type="button"
                      onClick={() => void openRosterModal(team)}
                      className="comic-btn flex w-full items-center justify-center gap-2 bg-[#34D399] px-4 py-2 text-xs sm:text-sm text-slate-900"
                    >
                      <Users className="h-4 w-4 stroke-[2.5]" />
                      Manage Roster
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status Tabs + Casual Only Toggle + Create Casual Match CTA */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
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
                  {status === 'ALL' ? 'All' : status}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setCasualOnly((prev) => !prev)}
                className={`comic-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs ${
                  casualOnly
                    ? 'bg-[#C084FC] text-slate-900'
                    : 'bg-[#F3E8FF] text-slate-900 hover:bg-[#E9D5FF]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 stroke-[2.5]" />
                {casualOnly ? 'Casual Only ✓' : 'Casual Only'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (teams.length >= 2) {
                  setHomeTeamCode(teams[0].teamCode);
                  setAwayTeamCode(teams[1].teamCode);
                }
                setCasualModalOpen(true);
              }}
              className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#FF8C1A] px-4 py-2 text-sm text-slate-900"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Create Casual Match
            </button>
          </div>

          {/* Search Bar by Team Name or Team Code */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[2.5] text-slate-500" />
              <input
                type="text"
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
                placeholder="Filter by team name or 6-char team code..."
                aria-label="Filter my matches by team name or team code"
                className="comic-input w-full py-2 pl-10 pr-9 text-sm font-bold text-slate-900 placeholder:text-slate-400"
              />
              {teamSearch && (
                <button
                  type="button"
                  onClick={() => setTeamSearch('')}
                  aria-label="Clear match search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-500 hover:text-slate-900"
                >
                  <X className="h-4 w-4 stroke-[2.5]" />
                </button>
              )}
            </div>

            <span className="comic-pill self-start bg-white px-3 py-1 text-xs text-slate-700 sm:self-auto">
              Showing {filteredMatches.length} of {matches.length}{' '}
              {matches.length === 1 ? 'Match' : 'Matches'}
            </span>
          </div>

          {/* Split-Pane Scrollable My Matches Center */}
          {filteredMatches.length === 0 ? (
            <EmptyStickerCard
              icon={<Flame className="h-7 w-7 stroke-[2.5] text-slate-900" />}
              title="No matching matches"
              description={
                teamSearch || casualOnly || matchFilter !== 'ALL'
                  ? 'Try clearing your search or toggling filters above.'
                  : 'Matches you create or are assigned to scorekeep appear right here — including standalone casual matches!'
              }
            />
          ) : (
            <div className="grid items-start gap-5 md:grid-cols-[340px_1fr] lg:grid-cols-[400px_1fr]">
              {/* Independently Scrollable Left List */}
              <div className="comic-card bg-[#FFFDF5] p-3">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
                    My Matches ({filteredMatches.length})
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

              {/* Right Match Spotlight with Live Clock, Highlights & Delete Action */}
              <div className="min-w-0">
                {selectedMatch && (
                  <MatchSpotlightPanel
                    match={selectedMatch}
                    onLiveMatchUpdate={handleLiveMatchUpdate}
                    canDelete={canDeleteSelectedMatch}
                    onDeleteRequest={() => setMatchToDelete(selectedMatch)}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Team Roster Manager Modal */}
      <ComicModal
        open={Boolean(rosterTeam)}
        title={rosterTeam ? `${rosterTeam.name} Roster` : 'Roster'}
        onClose={() => setRosterTeam(null)}
        accentClass="bg-[#34D399]"
      >
        {rosterTeam && (
          <div className="space-y-5">
            <form onSubmit={handleAddPlayer} className="space-y-3 rounded-2xl border-2 border-slate-900 bg-[#FFFBF0] p-4">
              <p className="font-display text-sm font-bold text-slate-900">
                Add New Player ({rosterTeam.teamCode})
              </p>
              <div className="grid gap-2.5 sm:grid-cols-[1fr_100px]">
                <input
                  type="text"
                  required
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Player full name"
                  className="comic-input px-3.5 py-2 text-sm font-bold"
                />
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={shirtNumber}
                  onChange={(e) => setShirtNumber(e.target.value)}
                  placeholder="# Shirt"
                  className="comic-input px-3 py-2 text-sm font-bold"
                />
              </div>
              <button
                type="submit"
                disabled={addingPlayer}
                className="comic-btn inline-flex w-full items-center justify-center gap-1.5 bg-[#FFD43B] px-4 py-2 text-sm text-slate-900"
              >
                <UserPlus className="h-4 w-4 stroke-[2.5]" />
                {addingPlayer ? 'Adding Player...' : 'Add Player'}
              </button>
            </form>

            {loadingRoster ? (
              <BouncyLoader label="Loading players..." />
            ) : rosterPlayers.length === 0 ? (
              <p className="py-4 text-center text-sm font-bold text-slate-500">
                No players on this roster yet. Add your first squad member above!
              </p>
            ) : (
              <ul className="space-y-2">
                {rosterPlayers.map((player) => (
                  <li
                    key={player.id}
                    className="flex items-center justify-between rounded-xl border-2 border-slate-900 bg-white px-3.5 py-2.5 shadow-[2px_2px_0px_0px_#0f172a]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-display flex h-8 w-8 items-center justify-center rounded-lg border-2 border-slate-900 bg-[#BAE6FD] text-xs font-bold text-slate-900">
                        {player.shirtNumber != null ? `#${player.shirtNumber}` : '—'}
                      </span>
                      <span className="font-display text-base font-bold text-slate-900">
                        {player.name}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </ComicModal>

      {/* Create Casual Match Modal */}
      <ComicModal
        open={casualModalOpen}
        title="Create Casual Match"
        onClose={() => setCasualModalOpen(false)}
        accentClass="bg-[#FF8C1A]"
      >
        <form onSubmit={handleCreateCasualMatch} className="space-y-4">
          <datalist id="my-team-codes">
            {teams.map((t) => (
              <option key={t.id} value={t.teamCode}>
                {t.name}
              </option>
            ))}
          </datalist>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
                Home Team Code
              </label>
              <input
                type="text"
                required
                list="my-team-codes"
                value={homeTeamCode}
                onChange={(e) => setHomeTeamCode(e.target.value.toUpperCase())}
                placeholder="e.g. A1B2C3"
                className="comic-input font-display w-full px-3.5 py-2.5 text-sm font-bold uppercase"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
                Away Team Code
              </label>
              <input
                type="text"
                required
                list="my-team-codes"
                value={awayTeamCode}
                onChange={(e) => setAwayTeamCode(e.target.value.toUpperCase())}
                placeholder="e.g. D4E5F6"
                className="comic-input font-display w-full px-3.5 py-2.5 text-sm font-bold uppercase"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Sport Type
            </label>
            <select
              value={casualSport}
              onChange={(e) => setCasualSport(e.target.value as SportType)}
              className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
            >
              <option value="FUTSAL">Futsal</option>
              <option value="BASKETBALL">Basketball</option>
              <option value="HANDBALL">Handball</option>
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
              placeholder="e.g. ref_mike"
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
              onClick={() => setCasualModalOpen(false)}
              className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingMatch}
              className="comic-btn bg-[#22C55E] px-5 py-2 text-sm text-slate-900"
            >
              {creatingMatch ? 'Creating...' : 'Create Casual Match'}
            </button>
          </div>
        </form>
      </ComicModal>

      {/* Delete Competition Confirmation Modal */}
      <ComicModal
        open={Boolean(compToDelete)}
        title="Delete Competition?"
        onClose={() => setCompToDelete(null)}
        accentClass="bg-[#FFE4E6]"
      >
        {compToDelete && (
          <div className="space-y-4">
            <p className="text-sm font-bold text-slate-700">
              Permanently delete <strong className="text-slate-900">{compToDelete.name}</strong> and all of its standings, matches, and events? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCompToDelete(null)}
                className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingComp}
                onClick={handleConfirmDeleteCompetition}
                className="comic-btn bg-[#FF4D6D] px-5 py-2 text-sm text-white"
              >
                {deletingComp ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        )}
      </ComicModal>

      {/* Delete Match Confirmation Modal */}
      <ComicModal
        open={Boolean(matchToDelete)}
        title="Delete Match?"
        onClose={() => setMatchToDelete(null)}
        accentClass="bg-[#FFE4E6]"
      >
        {matchToDelete && (
          <div className="space-y-4">
            <div className="comic-card-sm bg-[#FFFBF0] p-4 text-center">
              <p className="font-display text-lg font-bold text-slate-900">
                {matchToDelete.homeTeamName} {matchToDelete.homeScore} — {matchToDelete.awayScore}{' '}
                {matchToDelete.awayTeamName}
              </p>
            </div>
            <p className="text-sm font-bold text-slate-700">
              Permanently delete this match and its recorded events? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setMatchToDelete(null)}
                className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingMatch}
                onClick={handleConfirmDeleteMatch}
                className="comic-btn bg-[#FF4D6D] px-5 py-2 text-sm text-white"
              >
                {deletingMatch ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        )}
      </ComicModal>
    </div>
  );
}
