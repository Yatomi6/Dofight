import { startMockSupabase } from './mock-supabase.ts';
import { PUBLIC_MOCK_PORT } from './env.ts';

await startMockSupabase(PUBLIC_MOCK_PORT);
console.log(`Mock Supabase public démarré sur le port ${PUBLIC_MOCK_PORT}.`);
