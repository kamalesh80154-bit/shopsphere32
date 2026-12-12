import { useRef, useState } from 'react';
import { toast } from 'sonner';
export default function useTask() {
  const [busy, set] = useState(false);
  const lock = useRef(false);
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    try {
      await fn();
    } catch (err) {
      toast.error(err.message || 'Please try again');
    } finally {
      lock.current = false;
      set(false);
    }
  }
  return { busy, run };
}
