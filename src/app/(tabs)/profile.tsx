import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { isFinished, isReading } from '@/lib/books';
import { useLibrary } from '@/lib/library-store';
import { Colors, Radii, Screen } from '@/theme/tokens';

const GOAL = 24;

export default function ProfileScreen() {
  const { books } = useLibrary();

  const total = books.length;
  const finished = books.filter(isFinished).length;
  const reading = books.filter(isReading).length;
  const goalPct = Math.min(100, Math.round((finished / GOAL) * 100));

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
        {/* Full-bleed banner */}
        <View style={styles.banner}>
          {/* Replace assets/images/profile.png with your own photo (same name). */}
          <Image
            source={require('../../../assets/images/profile.png')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          {/* Darken toward the bottom: keeps the name legible AND gives a dark edge that
              clearly separates the photo from the white content below (not a white fade). */}
          <LinearGradient
            colors={['rgba(8,10,12,0.12)', 'rgba(8,10,12,0)', 'rgba(8,10,12,0.45)', 'rgba(8,10,12,0.92)']}
            locations={[0, 0.4, 0.78, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.bannerText}>
            <Text style={styles.name}>Reada</Text>
            <Text style={styles.since}>With you since 2026</Text>
          </View>
        </View>

        <View style={styles.body}>
          {/* Stats */}
          <View style={styles.stats}>
            <Stat value={String(total)} label="In library" />
            <Divider />
            <Stat value={String(finished)} label="Finished" />
            <Divider />
            <Stat value={String(reading)} label="Reading" />
          </View>

          {/* Reading goal */}
          <LinearGradient colors={[Colors.accent, Colors.accentDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.goal}>
            <View style={styles.goalHeader}>
              <Text style={styles.goalTitle}>2026 Reading Goal</Text>
              <Text style={styles.goalCount}>
                {finished} of {GOAL} books
              </Text>
            </View>
            <View style={styles.goalTrack}>
              <View style={[styles.goalFill, { width: `${goalPct}%` }]} />
            </View>
          </LinearGradient>
        </View>
      </ScrollView>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.white },
  banner: { width: '100%', height: 380, backgroundColor: '#1f2a24', overflow: 'hidden' },
  bannerText: { position: 'absolute', left: Screen.padX, right: Screen.padX, bottom: 56 },
  name: { fontSize: 30, fontWeight: '700', color: '#fff', letterSpacing: -0.4, textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 14 },
  since: { fontSize: 14.5, color: 'rgba(255,255,255,0.92)', marginTop: 3, textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 12 },

  body: { paddingHorizontal: Screen.padX, marginTop: -42 },
  stats: { flexDirection: 'row', backgroundColor: Colors.card, borderRadius: Radii.lg, paddingVertical: 18, paddingHorizontal: 8 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: '700', color: Colors.ink },
  statLabel: { fontSize: 12, color: Colors.gray, marginTop: 3 },
  divider: { width: 1, backgroundColor: Colors.hair },

  goal: { marginTop: 22, borderRadius: Radii.lg, padding: 20 },
  goalHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  goalTitle: { fontSize: 15, fontWeight: '600', color: '#eafff5' },
  goalCount: { fontSize: 13, color: '#eafff5', opacity: 0.85 },
  goalTrack: { marginTop: 12, height: 6, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  goalFill: { height: '100%', borderRadius: 4, backgroundColor: '#eafff5' },
});
