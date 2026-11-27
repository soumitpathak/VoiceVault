import { useMemo, useState } from 'react';
import { TEAM_SEAT_ROSTER } from '../data/seedData';
import { UserProfile, VoiceLog, WorkspaceMode } from '../types/voicevault';

interface TeamImpactViewProps {
  profile: UserProfile | null;
  logs: VoiceLog[];
  dictionaryCount: number;
  snippetsCount: number;
}

export function TeamImpactView({
  profile,
  logs,
  dictionaryCount,
  snippetsCount,
}: TeamImpactViewProps) {
  const [teamFilter, setTeamFilter] = useState<'all' | WorkspaceMode>('all');

  const personalStats = useMemo(() => {
    const totalWords =
      profile?.totalWordsLogged ?? logs.reduce((acc, l) => acc + l.wordCount, 0);
    const totalLogs = profile?.totalLogsCount ?? logs.length;
    const totalMatches =
      profile?.totalMatchedTerms ?? logs.reduce((acc, l) => acc + l.matchedTermsCount, 0);

    // Conservative 3x voice-vs-typing time saved estimate (~35 typed wpm vs ~120 spoken wpm)
    const minutesSaved = Math.round((totalWords / 38) * 0.72);
    const avgMatches = totalLogs > 0 ? (totalMatches / totalLogs).toFixed(1) : '0.0';

    return {
      totalWords,
      totalLogs,
      totalMatches,
      minutesSaved,
      avgMatches,
    };
  }, [profile, logs]);

  const filteredRoster = useMemo(
    () =>
      teamFilter === 'all'
        ? TEAM_SEAT_ROSTER
        : TEAM_SEAT_ROSTER.filter((m) => m.mode === teamFilter),
    [teamFilter]
  );

  return (
    <div className="space-y-8">
      {/* Personal User Activity Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-5 border-b border-slate-100">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Your Personalized Dictation Activity
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Live metrics synced from {profile?.displayName || 'your'} VoiceVault account ·{' '}
            {dictionaryCount} active dictionary terms · {snippetsCount} snippets
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-slate-500">Spoken Words Logged</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {personalStats.totalWords.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Saved Structured Logs</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {personalStats.totalLogs.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Avg Dictionary Matches / Log</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
              {personalStats.avgMatches}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Estimated Time Saved</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {personalStats.minutesSaved} min
            </p>
          </div>
        </div>
      </section>

      {/* Multi-Seat Team Benchmark Roster */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Multi-Seat Team Adoption Benchmarks
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Daily spoken word volume, dictionary match accuracy, and shift time savings across Indian outpatient clinic and warehouse roles.
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(['all', 'clinic', 'field'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTeamFilter(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  teamFilter === m
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m === 'all' ? 'All Seats (6)' : m === 'clinic' ? 'Clinic Team' : 'Field Ops Team'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Team Seat</th>
                <th className="py-3 px-4 font-medium">Setting / Facility</th>
                <th className="py-3 px-4 font-medium text-right">Daily Spoken Words</th>
                <th className="py-3 px-4 font-medium text-right">Dictionary Match Rate</th>
                <th className="py-3 px-4 font-medium text-right">Logs / Shift</th>
                <th className="py-3 px-6 font-medium text-right">Est. Minutes Saved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRoster.map((seat) => (
                <tr key={seat.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-6 whitespace-nowrap">
                    <p className="font-medium text-slate-900">{seat.name}</p>
                    <p className="text-xs text-slate-500">{seat.role}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                    <span
                      className={
                        seat.mode === 'clinic'
                          ? 'text-teal-700 font-medium'
                          : 'text-amber-700 font-medium'
                      }
                    >
                      {seat.mode === 'clinic' ? 'Clinic' : 'Field Ops'}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{seat.location}</span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                    {seat.dailyWords.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                    {seat.matchRate}%
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-700 tabular-nums">
                    {seat.logsToday}
                  </td>
                  <td className="py-3.5 px-6 text-right font-mono font-medium text-slate-900 tabular-nums">
                    {seat.minutesSaved} min
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
