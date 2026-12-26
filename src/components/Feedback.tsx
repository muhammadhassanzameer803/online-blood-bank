import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, shadow } from '@/lib/theme';
import { Body, Button, Heading, Icon, Strong } from './ui';

type Ask = { title: string; text: string; yes: string; danger?: boolean };
type Feedback = { toast: (text: string, bad?: boolean) => void; confirm: (ask: Ask) => Promise<boolean>; attempt: (work: () => Promise<unknown>, done?: string) => Promise<boolean> };
const Context = createContext<Feedback>(null as unknown as Feedback);
export const useFeedback = () => useContext(Context);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  const [note, setNote] = useState<{ text: string; bad?: boolean; key: number } | null>(null);
  const [ask, setAsk] = useState<(Ask & { answer: (yes: boolean) => void }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((text: string, bad?: boolean) => {
    clearTimeout(timer.current);
    setNote({ text, bad, key: Date.now() });
    timer.current = setTimeout(() => setNote(null), 4200);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const confirm = useCallback((question: Ask) => new Promise<boolean>((resolve) => setAsk({ ...question, answer: (yes) => { setAsk(null); resolve(yes); } })), []);
  /** Runs a server action and reports how it went. */
  const attempt = useCallback(async (work: () => Promise<unknown>, done?: string) => {
    try { await work(); if (done) toast(done); return true; } catch (error) { toast((error as Error).message, true); return false; }
  }, [toast]);

  return (
    <Context value={useMemo(() => ({ toast, confirm, attempt }), [toast, confirm, attempt])}>
      {children}
      {note && <Animated.View key={note.key} entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(160)} role="status" aria-live="polite" style={{ position: 'absolute', top: inset.top + 12, left: 16, right: 16, alignItems: 'center', pointerEvents: 'none' }}>
        <View style={{ maxWidth: 460, flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: color.ink, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16, ...shadow }}>
          <Icon name={note.bad ? 'alert-circle' : 'check-circle'} tint={note.bad ? color.blush : '#7FE0CF'} /><Strong tint={color.white} style={{ flexShrink: 1, fontSize: 15 }}>{note.text}</Strong></View>
      </Animated.View>}
      <Modal visible={!!ask} transparent animationType="fade" onRequestClose={() => ask?.answer(false)}>
        <Pressable aria-label="Close" onPress={() => ask?.answer(false)} style={{ flex: 1, backgroundColor: 'rgba(43,16,54,0.55)', alignItems: 'center', justifyContent: 'center', padding: 22 }}>
          <Pressable role="alertdialog" aria-label={ask?.title} style={{ width: '100%', maxWidth: 400, backgroundColor: color.card, borderRadius: 24, padding: 22, gap: 10, cursor: 'auto' }}>
            <Heading>{ask?.title}</Heading><Body>{ask?.text}</Body>
            <Button label={ask?.yes || ''} kind={ask?.danger ? 'danger' : 'primary'} onPress={() => ask?.answer(true)} style={{ marginTop: 8 }} />
            <Button label="Not now" kind="plain" onPress={() => ask?.answer(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </Context>
  );
}
