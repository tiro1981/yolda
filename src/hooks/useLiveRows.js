// Jadval qatorlarini real vaqtda kuzatish: avval bir marta o'qiladi, keyin har bir o'zgarish
// (postgres_changes) ro'yxatga qo'llanadi. Qayta ulanishda to'liq ro'yxat qayta o'qiladi.
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';

let channelSeq = 0;

/**
 * @param {object} opts
 * @param {string} opts.table      jadval nomi
 * @param {() => Promise<object[]>} opts.load  boshlang'ich qatorlarni o'qish
 * @param {string} [opts.filter]   realtime filtr, masalan "passenger_id=eq.<uid>"
 * @param {boolean} [opts.enabled] false — hech narsa qilinmaydi
 * @param {string} opts.key        o'zgarsa obuna qayta ochiladi
 */
export function useLiveRows({ table, load, filter, enabled = true, key }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setRows(null);
      setError(null);
      return undefined;
    }
    let alive = true;
    const map = new Map();
    const emit = () => alive && setRows([...map.values()]);
    setRows(null);
    setError(null);

    const fetchAll = async () => {
      try {
        const data = await loadRef.current();
        if (!alive) return;
        map.clear();
        for (const row of data || []) map.set(row.id, row);
        setError(null);
        emit();
      } catch (e) {
        console.warn(`${table} o'qilmadi:`, e);
        if (alive) setError(e);
      }
    };

    const channel = supabase
      .channel(`${table}-${key}-${++channelSeq}`)
      .on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, (p) => {
        if (p.eventType === 'DELETE') map.delete(p.old?.id);
        else if (p.new?.id) map.set(p.new.id, p.new);
        emit();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') fetchAll();
      });

    // Realtime ulanmasa ham ma'lumot ko'rinsin.
    fetchAll();

    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [table, filter, enabled, key, reloadTick]);

  const reload = useCallback(() => setReloadTick((t) => t + 1), []);
  return { rows, error, loading: enabled && rows == null && !error, reload };
}
