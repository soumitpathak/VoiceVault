import { useMemo } from 'react';
import { CLINIC_ROLES, FIELD_ROLES, TEAM_SEAT_ROSTER } from '../data/seedData';
import { UserProfile, VoiceLog, WorkspaceMode } from '../types/voicevault';

interface TeamImpactViewProps {
  activeMode: WorkspaceMode;
  activeRole: string;
  profile: UserProfile | null;
  logs: VoiceLog[];
  dictionaryCount: number;
  snippetsCount: number;
  onSelectSeat: (role: string) => void;
}

export function TeamImpactView({
  activeMode,
  activeRole,
  profile,
  logs,
  dictionaryCount,
  snippetsCount,
  onSelectSeat,
}: TeamImpactViewProps) {
  const isClinic = activeMode === 'clinic';
  const roles = isClinic ? CLINIC_ROLES : FIELD_ROLES;

  const portalStats = useMemo(() => {
    const totalWords = logs.reduce((acc, l) => acc + l.wordCount, 0);
    const totalLogs = logs.length;
    const totalMatches = logs.reduce((acc, l) => acc + l.matchedTermsCount, 0);
    const minutesSaved = Math.round((totalWords / 38) * 0.72);
    const avgMatches = totalLogs > 0 ? (totalMatches / totalLogs).toFixed(1) : '0.0';

    return {
      totalWords,
      totalLogs,
      totalMatches,
      minutesSaved,
      avgMatches,
    };
  }, [logs]);

  const liveSeatCounts = useMemo(() => {
    const map = new Map<string, { logs: number; words: number; matches: number }>();
    for (const r of roles) {
      map.set(r, { logs: 0, words: 0, matches: 0 });
    }
    for (const log of logs) {
      const current = map.get(log.role) ?? { logs: 0, words: 0, matches: 0 };
      current.logs += 1;
      current.words += log.wordCount;
      current.matches += log.matchedTermsCount;
      map.set(log.role, current);
    }
    return map;
  }, [logs, roles]);

  const portalRoster = useMemo(
    () => TEAM_SEAT_ROSTER.filter((m) => m.mode === activeMode),
    [activeMode]
  );

  return (
    <div className="space-y-8">
      {/* Portal Live Dictation Activity */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-5 border-b border-slate-100">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {isClinic ? 'Clinic Portal' : 'Warehouse Portal'} Live Dictation Activity
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Synced to {profile?.displayName || 'your'} workspace · {dictionaryCount} shared{' '}
            {isClinic ? 'clinical' : 'operations'} terms · {snippetsCount} reusable snippets
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-slate-500">Spoken Words Logged</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {portalStats.totalWords.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Saved Structured Logs</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {portalStats.totalLogs.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Avg Dictionary Matches / Log</p>
            <p
              className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
                isClinic ? 'text-teal-700' : 'text-amber-700'
              }`}
            >
              {portalStats.avgMatches}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Estimated Time Saved</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {portalStats.minutesSaved} min
            </p>
          </div>
        </div>
      </section>

      {/* Multi-Seat Team Roster (Live Seat Activity + Benchmarks) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {isClinic ? 'Outpatient Clinic Team Seats' : 'Warehouse & Field Operations Seats'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            All seats share the exact same live dictionary and snippets. Click any seat to switch into that role in the Voice Workspace.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="py-3 px-6 font-medium">Team Seat</th>
                <th className="py-3 px-4 font-medium">Facility</th>
                <th className="py-3 px-4 font-medium text-right">Your Session Logs</th>
                <th className="py-3 px-4 font-medium text-right">Daily Benchmark Words</th>
                <th className="py-3 px-4 font-medium text-right">Match Rate</th>
                <th className="py-3 px-6 font-medium text-right">Seat Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {portalRoster.map((seat) => {
                const live = liveSeatCounts.get(seat.role) ?? { logs: 0, words: 0, matches: 0 };
                const isCurrent = activeRole === seat.role;
                return (
                  <tr key={seat.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-6 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{seat.name}</p>
                      <p className="text-xs text-slate-500">{seat.role}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {seat.location}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                      {live.logs} ({live.words} w)
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-600 tabular-nums">
                      {(seat.dailyWords + live.words).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                      {seat.matchRate}%
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      {isCurrent ? (
                        <span
                          className={`text-xs font-medium ${
                            isClinic ? 'text-teal-700' : 'text-amber-700'
                          }`}
                        >
                          Active seat
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectSeat(seat.role)}
                          className="text-xs font-medium text-slate-700 hover:text-slate-900 underline cursor-pointer"
                        >
                          Switch to {seat.role}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
