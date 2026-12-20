// Unknown /app paths render the in-app 404 inside the shell (not the public one).
import { notFound } from 'next/navigation';

export default function AppCatchAll() {
  notFound();
}
