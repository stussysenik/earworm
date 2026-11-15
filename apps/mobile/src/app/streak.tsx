import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, target } from '@earworm/ui';
import { getDailyGoal } from '@/lib/db';
import { consumeFreeze, freezeState } from '@/lib/streak';
import { A11yPressable } from '@/components/A11yPressable';
import { useTokens } from '@/theme';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function StreakScreen() {
  const t = useTokens();
  const goal = getDailyGoal();
  const now = useMemo(() => new Date(), []);
  const [version, setVersion] = useState(0);

  const state = useMemo(() => freezeState(goal), [goal, version]);
  const { stamped, cells, available, candidate } = state;

  const firstWeekdayOffset =
    (new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1)).getUTCDay() + 6) % 7;

  const canFreeze = available === 1 && candidate !== null;
  const freezeLabel = canFreeze
    ? `Use freeze — covers ${candidate}`
    : available === 0
      ? 'Freeze used (30-day window)'
      : 'No missed day to freeze';

  const consume = () => {
    if (consumeFreeze(goal)) setVersion((v) => v + 1);
  };

  const monthTitle = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: spacing.lg, paddingTop: 64, paddingBottom: 48 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <A11yPressable
          label="Back to deck"
          onPress={() => router.back()}
          style={{ height: target, width: target, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={26} color={t.muted} />
        </A11yPressable>
        <Text style={{ color: t.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}>
          STAMP CARD
        </Text>
      </View>

      <View
        style={{
          marginTop: spacing.lg,
          backgroundColor: t.panel,
          borderRadius: radius.lg,
          padding: spacing.lg,
          borderWidth: 1,
          borderColor: t.line,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16 }}>{monthTitle}</Text>
          <Text style={{ color: t.faint, fontFamily: 'Menlo', fontSize: 10, letterSpacing: 1.2 }}>
            {goal} CARDS / DAY
          </Text>
        </View>

        <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
          {WEEKDAYS.map((day, i) => (
            <Text
              key={i}
              style={{
                flex: 1,
                textAlign: 'center',
                color: t.faint,
                fontFamily: 'Menlo',
                fontSize: 11,
              }}
            >
              {day}
            </Text>
          ))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm }}>
          {Array.from({ length: firstWeekdayOffset }).map((_, i) => (
            <View key={`pad-${i}`} style={{ width: `${100 / 7}%`, aspectRatio: 1 }} />
          ))}
          {cells.map((cell) => (
            <View
              key={cell.day}
              style={{ width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              <StampDot status={cell.status} day={cell.day} />
            </View>
          ))}
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          marginTop: spacing.xl,
          borderTopWidth: 1,
          borderTopColor: t.line,
          paddingTop: spacing.lg,
        }}
      >
        <StatBlock label="CURRENT" value={String(stamped.current)} />
        <StatBlock label="BEST" value={String(stamped.best)} />
        <StatBlock label="FREEZES" value={String(available)} />
      </View>

      <Text style={{ color: t.muted, fontSize: 13, lineHeight: 21, marginTop: spacing.lg }}>
        Each stamp means the daily goal was met. One freeze is consumable per 30 days; it
        covers the most recent unmet day. A missed day with no freeze breaks the run, but the
        best stays inked.
      </Text>

      <A11yPressable
        label={canFreeze ? `Use freeze to cover ${candidate}` : freezeLabel}
        onPress={consume}
        disabled={!canFreeze}
        accessibilityState={{ disabled: !canFreeze }}
        style={{
          marginTop: spacing.md,
          height: 48,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: canFreeze ? t.accent : t.line,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: canFreeze ? t.accent : t.faint, fontWeight: '600' }}>
          {freezeLabel}
        </Text>
      </A11yPressable>

      <Milestones best={stamped.best} />
    </ScrollView>
  );
}

function StampDot({ status, day }: { status: string; day: number }) {
  const t = useTokens();
  const size = 40;
  const base = {
    width: size,
    height: size,
    borderRadius: size / 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  if (status === 'hit' || status === 'today-hit') {
    return (
      <View style={[base, { backgroundColor: t.accent }]}>
        <Text style={{ color: t.onAccent, fontWeight: '800', fontSize: 12 }}>{day}</Text>
      </View>
    );
  }
  if (status === 'today-open') {
    return (
      <View
        style={[
          base,
          { borderWidth: 2, borderColor: t.accent, borderStyle: 'dashed' },
        ]}
      >
        <Text style={{ color: t.accent, fontWeight: '800', fontSize: 12 }}>{day}</Text>
      </View>
    );
  }
  if (status === 'miss') {
    return (
      <View style={base}>
        <Text style={{ color: t.faint, fontSize: 12 }}>{day}</Text>
      </View>
    );
  }
  return (
    <View style={base}>
      <Text style={{ color: t.line, fontSize: 12 }}>{day}</Text>
    </View>
  );
}

function StatBlock({ label, value }: { label: string; value: string }) {
  const t = useTokens();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: t.faint, fontFamily: 'Menlo', fontSize: 10, letterSpacing: 1.6 }}>
        {label}
      </Text>
      <Text style={{ color: t.ink, fontWeight: '800', fontSize: 34, letterSpacing: -1 }}>
        {value}
      </Text>
    </View>
  );
}

function Milestones({ best }: { best: number }) {
  const t = useTokens();
  const marks = [7, 30, 100];
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl }}>
      {marks.map((mark) => {
        const achieved = best >= mark;
        return (
          <View
            key={mark}
            style={{
              flex: 1,
              borderRadius: radius.md,
              paddingVertical: spacing.md,
              borderWidth: 1,
              borderColor: achieved ? t.accent : t.line,
              borderStyle: achieved ? 'solid' : 'dashed',
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                color: achieved ? t.accent : t.faint,
                fontWeight: '800',
                fontSize: 18,
              }}
            >
              {mark}
            </Text>
            <Text style={{ color: t.faint, fontSize: 9, letterSpacing: 1.5, fontFamily: 'Menlo' }}>
              DAYS
            </Text>
          </View>
        );
      })}
    </View>
  );
}
