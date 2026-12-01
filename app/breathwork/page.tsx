import { redirect } from 'next/navigation';

// Preserve the original preview link; the existing dashboard owns authentication.
export default function BreathworkPage() {
  redirect('/?section=Breath+Work');
}
