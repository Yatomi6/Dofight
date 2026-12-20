import { expect, it, vi } from 'vitest';
import { GET } from '../../src/routes/ads.txt/+server.js';
import { load } from '../../src/routes/soutenir/+page.server.js';

vi.mock('$app/env/private', () => ({
	ADSENSE_CLIENT: 'ca-pub-1234567890123456',
	ADSENSE_SLOT: '1234567890',
	ADSENSE_CMP_CERTIFIED: 'false'
}));

it('déclare le compte pour vérification avant la CMP sans diffuser de publicité', async () => {
	const response = await GET({ locals: { supabase: null } } as never);
	expect(await response.text()).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');
	expect(await load({ locals: { supabase: null } } as never)).toMatchObject({ ads: [] });
});
